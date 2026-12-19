const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync(
  require("node:path").join(__dirname, "..", "build", "NaolibGo.js"),
  "utf8",
);

const storedTrip = JSON.stringify({
  line: "C6",
  name: "Couchant",
  slug: "couchant",
  dest: "Hermeland",
});
async function runScript(
  data: unknown,
  widgetParameter: string | null = "Travail",
  saved: Record<string, string> = { "monbus.nantes.v1.Travail": storedTrip },
  requests: string[] = [],
  runsInWidget = true,
  queryParameters: Record<string, string> = {},
): Promise<string[]> {
  const texts = [];
  class ListWidget {
    addText(text: unknown) {
      texts.push(String(text));
      return {
        font: null,
        textColor: null,
        lineLimit: 0,
        minimumScaleFactor: 1,
      };
    }
    addSpacer() {}
    setPadding() {}
    async presentSmall() {}
  }
  class Alert {
    addTextField() {}
    addAction() {}
    addCancelAction() {}
    async presentAlert() {
      return 0;
    }
    async presentSheet() {
      return 0;
    }
    textFieldValue() {
      return "";
    }
  }
  class Request {
    constructor(url: string) {
      requests.push(url);
    }
    async loadJSON(): Promise<unknown> {
      return data;
    }
  }
  const context = {
    config: { runsInWidget, widgetFamily: "small" },
    args: { widgetParameter, queryParameters },
    Keychain: {
      contains: (key) => Object.hasOwn(saved, key),
      get: (key) => saved[key],
      set() {},
    },
    Request,
    Alert,
    Safari: { open() {} },
    ListWidget,
    Color: class {
      value: string;
      constructor(value: string) {
        this.value = value;
      }
    },
    Font: { boldSystemFont: (size) => size, systemFont: (size) => size },
    URLScheme: { forRunningScript: () => "scriptable://run" },
    Script: { setWidget() {}, complete() {} },
    console: { log() {} },
    Date,
    encodeURIComponent,
    Math,
    String,
    Array,
    Number,
    JSON,
    Error,
  };
  await vm.runInNewContext(`(async () => { ${source}\n })()`, context);
  return texts;
}

test("requires a profile even when an old unnamed trip exists", async () => {
  for (const parameter of [null, "", "  ", " |menu "]) {
    const requests = [];
    const texts = await runScript(
      null,
      parameter,
      { "monbus.nantes.v1": storedTrip },
      requests,
    );
    assert.match(texts.join(" "), /paramètre/i);
    assert.deepEqual(requests, []);
  }
});

test("falls back to rendering the widget when opening live tracking fails", async () => {
  const texts = await runScript(
    null,
    "",
    { "monbus.nantes.v1.Travail": storedTrip },
    [],
    false,
    { profil: "Travail", action: "suivi" },
  );
  assert.ok(texts.includes("Couchant"));
});

test("an unconfigured named profile asks for a trip without fetching departures", async () => {
  const requests = [];
  const texts = await runScript(null, "Maison", {}, requests);
  assert.match(texts.join(" "), /Maison.*choisir le trajet/);
  assert.deepEqual(requests, []);
});

const now = Date.now();
type Departure = {
  line: string;
  destination: string;
  time: string;
  minutes: number;
  realtime: boolean;
  canceled?: boolean;
};
const payload = (next: Departure[]) => ({
  available: true,
  updated: new Date(now).toISOString(),
  next,
  alerts: [] as { lines: string[]; ended: boolean }[],
});

test("shows matching live departures and marks scheduled times", async () => {
  const texts = await runScript(
    payload([
      {
        line: "C6",
        destination: "Hermeland",
        time: "13:10",
        minutes: 5,
        realtime: true,
      },
      {
        line: "C6",
        destination: "Hermeland",
        time: "13:20",
        minutes: 15,
        realtime: false,
      },
      {
        line: "C1",
        destination: "Hermeland",
        time: "13:11",
        minutes: 6,
        realtime: true,
      },
      {
        line: "C6",
        destination: "Gare",
        time: "13:12",
        minutes: 7,
        realtime: true,
      },
      {
        line: "C6",
        destination: "Hermeland",
        time: "13:13",
        minutes: 8,
        realtime: true,
        canceled: true,
      },
    ]),
  );
  assert.ok(texts.includes("13:10"));
  assert.ok(texts.includes("13:20*"));
  assert.ok(
    !texts.some(
      (text) =>
        text.includes("13:11") ||
        text.includes("13:12") ||
        text.includes("13:13"),
    ),
  );
});

test("shows grouped line variants only for the selected destination", async () => {
  const trip = JSON.stringify({
    line: "1",
    lines: ["1", "1B"],
    name: "Commerce",
    slug: "commerce",
    dest: "Beaulieu",
  });
  const texts = await runScript(
    payload([
      {
        line: "1",
        destination: "Beaulieu",
        time: "13:10",
        minutes: 5,
        realtime: true,
      },
      {
        line: "1B",
        destination: "Beaulieu",
        time: "13:12",
        minutes: 7,
        realtime: true,
      },
      {
        line: "1",
        destination: "François Mitterrand",
        time: "13:14",
        minutes: 9,
        realtime: true,
      },
      {
        line: "2",
        destination: "Beaulieu",
        time: "13:16",
        minutes: 11,
        realtime: true,
      },
    ]),
    "Travail",
    { "monbus.nantes.v1.Travail": trip },
  );
  assert.ok(texts.includes("13:10"));
  assert.ok(texts.includes("13:12"));
  assert.ok(
    !texts.some((text) => text.includes("13:14") || text.includes("13:16")),
  );
});

test("matches a selected destination when the API combines it with another terminal", async () => {
  const trip = JSON.stringify({
    line: "1",
    name: "Bd de Doulon",
    slug: "bd-de-doulon",
    dest: "Beaujoire",
  });
  const texts = await runScript(
    payload([
      {
        line: "1",
        destination: "Beaujoire / Babinière",
        time: "17:37",
        minutes: 1,
        realtime: true,
      },
    ]),
    "Travail",
    { "monbus.nantes.v1.Travail": trip },
  );
  assert.ok(texts.includes("17:37"));
});

test("marks the selected line when an active incident affects it", async () => {
  const data = payload([]);
  data.alerts = [
    { lines: ["C1"], ended: false },
    { lines: ["C6"], ended: false },
    { lines: ["C6"], ended: true },
  ];
  const texts = await runScript(data);
  assert.ok(texts.some((text) => text.includes("⚠️ C6 → Hermeland")));
});

test("does not mark the selected line for unrelated incidents", async () => {
  const data = payload([]);
  data.alerts = [{ lines: ["C1"], ended: false }];
  const texts = await runScript(data);
  assert.ok(!texts.some((text) => text.includes("⚠️")));
});

test("rejects stale departure data", async () => {
  const stale = payload([
    {
      line: "C6",
      destination: "Hermeland",
      time: "13:10",
      minutes: 5,
      realtime: true,
    },
  ]);
  stale.updated = new Date(now - 11 * 60 * 1000).toISOString();
  const texts = await runScript(stale);
  assert.ok(texts.some((text) => text.includes("Données trop anciennes")));
});
