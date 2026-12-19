const { test } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const vm = require("node:vm")

const source = fs.readFileSync(require("node:path").join(__dirname, "..", "NaolibGo.js"), "utf8")

async function runScript(data) {
  const texts = []
  class ListWidget {
    addText(text) {
      texts.push(String(text))
      return { font: null, textColor: null, lineLimit: 0, minimumScaleFactor: 1 }
    }
    addSpacer() {}
    setPadding() {}
  }
  class Request {
    async loadJSON() { return data }
  }
  const context = {
    config: { runsInWidget: true, widgetFamily: "small" },
    args: { widgetParameter: "", queryParameters: {} },
    Keychain: { contains: () => false, get: () => "", set() {} },
    Request,
    ListWidget,
    Color: class { constructor(value) { this.value = value } },
    Font: { boldSystemFont: size => size, systemFont: size => size },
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
  }
  await vm.runInNewContext(`(async () => { ${source}\n })()`, context)
  return texts
}

const now = Date.now()
const payload = next => ({
  available: true,
  updated: new Date(now).toISOString(),
  next,
})

test("shows matching live departures and marks scheduled times", async () => {
  const texts = await runScript(payload([
    { line: "C6", destination: "Hermeland", time: "13:10", minutes: 5, realtime: true },
    { line: "C6", destination: "Hermeland", time: "13:20", minutes: 15, realtime: false },
    { line: "C1", destination: "Hermeland", time: "13:11", minutes: 6, realtime: true },
    { line: "C6", destination: "Gare", time: "13:12", minutes: 7, realtime: true },
    { line: "C6", destination: "Hermeland", time: "13:13", minutes: 8, realtime: true, canceled: true },
  ]))
  assert.ok(texts.includes("13:10"))
  assert.ok(texts.includes("13:20*"))
  assert.ok(!texts.some(text => text.includes("13:11") || text.includes("13:12") || text.includes("13:13")))
})

test("rejects stale departure data", async () => {
  const stale = payload([{ line: "C6", destination: "Hermeland", time: "13:10", minutes: 5, realtime: true }])
  stale.updated = new Date(now - 11 * 60 * 1000).toISOString()
  const texts = await runScript(stale)
  assert.ok(texts.some(text => text.includes("Données trop anciennes")))
})
