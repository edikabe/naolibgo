const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("le fichier partagé contient le widget courant et ses réglages Scriptable", () => {
  const read = (name) =>
    fs
      .readFileSync(path.join(__dirname, "..", "build", name), "utf8")
      .replace(/\r\n/g, "\n");
  const bundle = JSON.parse(read("NaolibGo.scriptable"));
  const [, , icon, ...lines] = read("NaolibGo.js").split("\n");
  assert.equal(bundle.name, "NaolibGO");
  assert.equal(bundle.always_run_in_app, false);
  assert.deepEqual(bundle.share_sheet_inputs, []);
  assert.equal(
    icon,
    `// icon-color: ${bundle.icon.color}; icon-glyph: ${bundle.icon.glyph};`,
  );
  assert.ok(
    bundle.script.includes(
      fs.readFileSync(path.join(__dirname, "..", "LICENSE"), "utf8").trim(),
    ),
  );
  assert.ok(
    bundle.script === lines.join("\n"),
    "Exécuter npm run package:scriptable après modification du widget",
  );
});
