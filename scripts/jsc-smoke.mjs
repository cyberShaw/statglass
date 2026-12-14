// Bundles test/jsc/smoke.ts and runs it under macOS's JavaScriptCore shell, the engine Tinycast uses.
// Exits non-zero when any check fails. Dev-only.
import { execFileSync } from "child_process";
import { build } from "esbuild";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

const JSC = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc";

// jsc has no console or timers. Timers never fire here: the smoke test answers every request at once.
const prelude = `
var console = { log: print, warn: print, error: print, info: print, debug: function () {} };
var __timers = 0;
var setTimeout = function () { return ++__timers; };
var clearTimeout = function () {};
var setInterval = function () { return ++__timers; };
var clearInterval = function () {};
var globalThis = this;
`;

const out = await build({
  entryPoints: ["test/jsc/smoke.ts"],
  bundle: true,
  write: false,
  format: "iife",
  platform: "neutral",
  target: "es2022",
  mainFields: ["module", "main"],
  logLevel: "error",
  loader: { ".txt": "text" },
  plugins: [
    {
      // Node built-ins don't exist in jsc: any call into one fails the smoke test loudly.
      name: "node-stubs",
      setup(b) {
        b.onResolve({ filter: /^(fs|path|os|child_process|crypto|http|https|zlib|url)$/ }, (a) => ({
          path: a.path,
          namespace: "stub",
        }));
        b.onLoad({ filter: /.*/, namespace: "stub" }, (a) => ({
          contents: `module.exports = new Proxy({}, { get: (_, k) => k === "__esModule" ? false : function () { throw new Error("Node API ${"${a.path}"}." + String(k) + " called under jsc"); } });`,
          loader: "js",
        }));
      },
    },
  ],
});
const dir = mkdtempSync(join(tmpdir(), "statglass-jsc-"));
const file = join(dir, "smoke.js");
writeFileSync(file, prelude + out.outputFiles[0].text);
let text = "";
try {
  text = execFileSync(JSC, [file], { encoding: "utf8", timeout: 60_000 });
} catch (e) {
  text = `${e.stdout ?? ""}${e.stderr ?? ""}`;
}
rmSync(dir, { recursive: true, force: true });
process.stdout.write(text);
process.exit(/^OK /m.test(text) && !/FAIL/.test(text) ? 0 : 1);
