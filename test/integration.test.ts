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
