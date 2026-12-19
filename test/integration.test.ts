const { test } = require("node:test");
const assert = require("node:assert/strict");

const base = "https://nantes-mobilite.fr";

async function get(url: string): Promise<Response> {
  let error: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(15_000),
      });
      if (response.ok) return response;
      error = new Error(`HTTP ${response.status} for ${url}`);
      if (response.status < 500 && response.status !== 429) throw error;
    } catch (e) {
      error = e;
    }
    if (attempt < 2)
      await new Promise((resolve) =>
        setTimeout(resolve, 2_000 * (attempt + 1)),
      );
  }
  throw error;
}

test("Naolib departure API returns fresh data in the format expected by the widget", async () => {
  const response = await get(`${base}/api_map_next.php?slug=couchant`);
  const data = await response.json();
  assert.equal(data.available, true, "departure feed is unavailable");
  assert.ok(Array.isArray(data.next), "departure feed has no next array");
  const updated = Date.parse(data.updated);
  const age = Date.now() - updated;
  assert.ok(
    Number.isFinite(updated),
    "departure feed has an invalid updated timestamp",
  );
  assert.ok(
    age >= -60_000 && age <= 600_000,
    `departure data is stale or has a future timestamp (${age} ms)`,
  );
  for (const departure of data.next) {
    assert.equal(typeof departure.line, "string");
    assert.equal(typeof departure.destination, "string");
    assert.equal(typeof departure.time, "string");
    assert.equal(typeof departure.minutes, "number");
    assert.equal(typeof departure.canceled, "boolean");
    assert.equal(typeof departure.realtime, "boolean");
  }
});

test("lines 1 and 1B expose overlapping stop lists for the grouped selector", async () => {
  const pages = await Promise.all(
    ["1", "1b"].map(async (line) =>
      (await get(`${base}/ligne-${line}`)).text(),
    ),
  );
  const stops = pages.map((html) =>
    [...html.matchAll(/<a class="ln-st" href="\/([^"]+)">([^<]+)<\/a>/g)].map(
      ([, slug]) => slug,
    ),
  );
  assert.ok(
    stops.every((list) => list.length),
    "a line page has no stops",
  );
  const shared = stops[0].filter((slug) => stops[1].includes(slug));
  assert.ok(shared.length, "lines 1 and 1B have no shared stops to group");
  const response = await get(
    `${base}/api_map_next.php?slug=${encodeURIComponent(shared[0])}`,
  );
  const data = await response.json();
  assert.equal(data.available, true, "shared stop has no departure data");
  assert.ok(Array.isArray(data.next), "shared stop has no departure list");
  for (const departure of data.next) {
    assert.equal(typeof departure.line, "string");
    assert.equal(typeof departure.destination, "string");
  }
});

test("line 1 Babinière route can merge the trunk stops with the Ranzay branch", async () => {
  const html = await (await get(`${base}/ligne-1`)).text();
  const routes = [
    ...html.matchAll(/<ul class="ln-stops">([\s\S]*?)<\/ul>/g),
  ].map(([, block]) =>
    [...block.matchAll(/<a class="ln-st" href="\/([^"]+)">([^<]+)<\/a>/g)].map(
      ([, slug, name]) => ({ slug, name }),
    ),
  );
  const trunk = routes.find((route) => route.at(-1)?.name === "Beaujoire");
  const branch = routes.find((route) => route.at(-1)?.name === "Babinière");
  assert.ok(trunk && branch, "trunk or Babinière branch is missing");
  const junction = trunk.findIndex(
    (stop) => stop.slug === "haluchere-batignolles",
  );
  assert.ok(junction >= 0, "trunk has no Haluchère junction");
  const terminal = branch[branch.length - 1];
  assert.ok(terminal, "Babinière terminal is missing");
  const merged = [
    ...trunk.slice(0, junction + 1),
    ...branch.slice(0, -1),
    terminal,
  ];
  const positions = [
    "bd-de-doulon",
    "haluchere-batignolles",
    "ranzay",
    "babiniere",
  ].map((slug) => merged.findIndex((stop) => stop.slug === slug));
  assert.ok(positions.every((position) => position >= 0));
  assert.deepEqual(
    positions,
    [...positions].sort((a, b) => a - b),
  );
});

test("line page still exposes stop lists used by the trip selector", async () => {
  const response = await get(`${base}/ligne-c6`);
  const html = await response.text();
  assert.match(
    html,
    /<ul class="ln-stops">/,
    "line page no longer contains stop lists",
  );
  assert.match(
    html,
    /<a class="ln-st" href="\/couchant">/,
    "sample stop is missing from the line page",
  );
});
