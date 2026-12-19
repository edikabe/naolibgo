const scriptableGlobals = Object.fromEntries([
  "Alert", "Color", "Font", "Keychain", "ListWidget", "Request", "Safari", "Script", "URLScheme",
  "args", "config",
].map(name => [name, "readonly"]))

module.exports = [{
  files: ["build/NaolibGo.js", "scripts/*.js", "test/*.test.js"],
  languageOptions: {
    ecmaVersion: "latest",
    sourceType: "module",
    globals: {
      ...scriptableGlobals,
      AbortSignal: "readonly",
      __dirname: "readonly",
      console: "readonly",
      fetch: "readonly",
      module: "readonly",
      process: "readonly",
      require: "readonly",
      setTimeout: "readonly",
    },
  },
  rules: {
    "no-constant-binary-expression": "error",
    "no-dupe-keys": "error",
    "no-unreachable": "error",
    "no-unused-vars": ["error", { args: "none" }],
  },
}]
