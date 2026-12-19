const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync(
  require("node:path").join(__dirname, "..", "build", "NaolibGo.js"),
  "utf8",
);

type LabelStyle = { font: string | null; textColor: { value: string } | null };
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
  hooks: {
    catalogue?: { lines: unknown[] };
    html?: Record<string, string>;
    sheetChoices?: number[];
    sheets?: string[][];
    openedUrls?: string[];
    refreshButtons?: string[];
    links?: string[];
    styles?: LabelStyle[];
    icons?: { symbol: string; tintColor?: { value: string } }[];
    widgetFamily?: string;
  } = {},
): Promise<string[]> {
  const texts = [];
  const sheetChoices = hooks.sheetChoices ?? [];
  class ListWidget {
    addStack() {
      return new WidgetStack();
    }
    addText(text: unknown) {
      texts.push(String(text));
      const label = {
        font: null,
        textColor: null,
        lineLimit: 0,
        minimumScaleFactor: 1,
      };
      hooks.styles?.push(label);
      return label;
    }
    addSpacer() {}
    setPadding() {}
    async presentSmall() {}
  }
  class WidgetStack extends ListWidget {
    set url(value: string) {
      hooks.links?.push(value);
    }
    layoutHorizontally() {}
    centerAlignContent() {}
    addImage(symbol: string) {
      const icon = { symbol };
      hooks.icons?.push(icon);
      return icon;
    }
    addRefreshButton(title: string) {
      hooks.refreshButtons?.push(title);
    }
  }
  class Alert {
    actions: string[] = [];
    addTextField() {}
    addAction(action: string) {
      this.actions.push(action);
    }
    addCancelAction() {}
    async presentAlert() {
      return 0;
    }
    async presentSheet() {
      hooks.sheets?.push([...this.actions]);
      return sheetChoices.shift() ?? 0;
    }
    textFieldValue() {
      return "";
    }
  }
  class Request {
    url: string;
    constructor(url: string) {
      this.url = url;
      requests.push(url);
    }
    async loadJSON(): Promise<unknown> {
      return this.url.includes("bus-tracker.fr/api/networks")
        ? hooks.catalogue
        : data;
    }
    async loadString(): Promise<string> {
      return hooks.html?.[this.url] ?? "";
    }
  }
  const context = {
    config: { runsInWidget, widgetFamily: hooks.widgetFamily ?? "small" },
    args: { widgetParameter, queryParameters },
    Keychain: {
      contains: (key) => Object.hasOwn(saved, key),
      get: (key) => saved[key],
      set: (key, value) => {
        saved[key] = value;
      },
    },
    Request,
    Alert,
    Safari: { open: (url: string) => hooks.openedUrls?.push(url) },
    ListWidget,
    SFSymbol: { named: (image: string) => ({ image }) },
    Size: class {},
    Color: class {
      value: string;
      constructor(value: string) {
        this.value = value;
      }
    },
    Font: {
      boldSystemFont: (size) => `bold ${size}`,
      systemFont: (size) => `regular ${size}`,
    },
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

test("puts travel information before settings and opens traffic for the selected line", async () => {
  const sheets: string[][] = [];
  const openedUrls: string[] = [];
  await runScript(
    payload([]),
    "",
    undefined,
    [],
    false,
    { profil: "Travail" },
    { sheets, sheetChoices: [2], openedUrls },
  );
  assert.deepEqual(sheets[0], [
    "Voir les horaires",
    "Suivre la ligne en direct",
    "En savoir plus · info trafic",
    "Changer mon arrêt",
    "Changer la couleur",
    "Toucher du petit widget et de l’écran verrouillé",
    "Renommer l’arrêt et le sens",
  ]);
  assert.deepEqual(openedUrls, [
    "https://nantes-mobilite.fr/info-trafic?ligne=C6",
  ]);
});

test("keeps category labels separate from the bus line sort key", async () => {
  const sheets: string[][] = [];
  const requests: string[] = [];
  const lines = [
    { id: 1, number: "C2", type: "BUS" },
    { id: 2, number: "10", type: "BUS" },
    { id: 3, number: "1B", type: "BUS" },
    { id: 4, number: "C1", type: "BUS" },
    { id: 5, number: "5", type: "BUS" },
    { id: 6, number: "4", type: "BUS" },
    { id: 7, number: "1", type: "TRAMWAY" },
    { id: 8, number: "Navibus 1", type: "FERRY" },
  ];
  await runScript(
    payload([]),
    "",
    {},
    requests,
    false,
    { profil: "Travail" },
    {
      catalogue: { lines },
      html: {
        "https://nantes-mobilite.fr/ligne-4":
          '<ul class="ln-stops"><a class="ln-st" href="/arret">Arrêt</a><a class="ln-st" href="/destination">Destination</a></ul>',
      },
      sheetChoices: [1, 0, 0, 0],
      sheets,
    },
  );
  assert.deepEqual(sheets[0], ["Tram", "Bus et navettes", "Navibus"]);
  assert.deepEqual(sheets[1], ["4", "5", "C1", "C2", "10"]);
});

test("adds a refresh button to configured home screen widgets", async () => {
  const refreshButtons: string[] = [];
  await runScript(
    payload([]),
    undefined,
    undefined,
    [],
    true,
    {},
    { refreshButtons },
  );
  assert.deepEqual(refreshButtons, ["↻"]);

  refreshButtons.length = 0;
  await runScript(
    payload([]),
    undefined,
    undefined,
    [],
    true,
    {},
    {
      refreshButtons,
      widgetFamily: "accessoryInline",
    },
  );
  assert.deepEqual(refreshButtons, []);
});

test("matches the catalogue typography and colours on the small widget", async () => {
  const styles: LabelStyle[] = [];
  const data = payload(
    ["08:12", "08:22", "08:32"].map((time, index) => ({
      line: "C6",
      destination: "Hermeland",
      time,
      minutes: 7 + 10 * index,
      realtime: true,
    })),
  );
  const texts = await runScript(
    data,
    undefined,
    undefined,
    [],
    true,
    {},
    { styles },
  );
  assert.deepEqual(
    styles.map(({ font, textColor }, i) => [texts[i], font, textColor?.value]),
    [
      ["C6 → Hermeland", "bold 14", "#B6FFBE"],
      ["Couchant", "regular 14", "#FFFFFF"],
      ["08:12", "bold 32", "#FFFFFF"],
      ["Puis 08:22 · 08:32", "regular 14", "#FFFFFF"],
      [`MAJ ${data.updated.slice(11, 16)}`, "regular 12", "#C4DFCE"],
    ],
  );
});

test("adapts the departures to wider widgets and keeps both actions and refresh", async () => {
  const data = payload(
    ["22:05", "22:15", "22:25"].map((time, i) => ({
      line: "C6",
      destination: "Hermeland",
      time,
      minutes: 3 + i * 10,
      realtime: i !== 2,
    })),
  );
  for (const widgetFamily of ["medium", "large", "extraLarge"]) {
    const links: string[] = [];
    const refreshButtons: string[] = [];
    const texts = await runScript(
      data,
      undefined,
      undefined,
      [],
      true,
      {},
      {
        widgetFamily,
        links,
        refreshButtons,
      },
    );
    const departures =
      widgetFamily === "medium"
        ? ["22:05", "Puis 22:15 · 22:25*"]
        : ["22:05", "Temps réel", "22:15", "Temps réel", "22:25*", "Prévu"];
    assert.deepEqual(texts.slice(2, 2 + departures.length), departures);
    assert.deepEqual(links, [
      "scriptable://run?profil=Travail&action=suivi",
      "scriptable://run?profil=Travail",
    ]);
    assert.deepEqual(refreshButtons, ["↻"]);
  }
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
  assert.ok(texts.includes("Puis 13:20*"));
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
  assert.ok(texts.includes("Puis 13:12"));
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
  const icons = [];
  const texts = await runScript(
    data,
    undefined,
    undefined,
    [],
    true,
    {},
    { icons },
  );
  assert.equal(texts[0], "C6 → Hermeland");
  assert.equal(icons.length, 1);
  assert.equal(icons[0].symbol, "exclamationmark.triangle.fill");
  assert.equal(icons[0].tintColor.value, "#FFD08A");

  const inline = await runScript(
    data,
    undefined,
    undefined,
    [],
    true,
    {},
    {
      widgetFamily: "accessoryInline",
    },
  );
  assert.match(inline[0], /^⚠️ C6 → Hermeland/);
});

test("does not mark the selected line for unrelated incidents", async () => {
  const data = payload([]);
  data.alerts = [
    { lines: ["C1"], ended: false },
    { lines: ["C6"], ended: true },
  ];
  const icons = [];
  const texts = await runScript(
    data,
    undefined,
    undefined,
    [],
    true,
    {},
    { icons },
  );
  assert.deepEqual(icons, []);
  assert.equal(texts[0], "C6 → Hermeland");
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
