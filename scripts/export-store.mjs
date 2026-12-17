#!/usr/bin/env node
// Makes a clean copy of the extension for the Raycast Store: no tests, docs, agent files, spike, post-launch code,
// dev scripts or binaries. Usage: node scripts/export-store.mjs [output folder] (default ../statglass-store).
// Then, in the output: npm install && npm run build && npm run lint.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const out = path.resolve(process.argv[2] ?? path.join(root, "..", "statglass-store"));
const MARK = ".statglass-export";
const MAX_BYTES = 1024 * 1024;

// What goes in: whole folders (only files git tracks) and single files.
const FOLDERS = ["src", "assets", "swift", "metadata"];
const FILES = [
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "eslint.config.mjs",
  ".prettierrc",
  "README.md",
  "CHANGELOG.md",
  "LICENSE",
  "THIRD_PARTY_NOTICES.md",
];
const REQUIRED = new Set(["package.json", "README.md", "store/README.md", "CHANGELOG.md", "LICENSE"]);
// Never shipped, even if tracked inside a shipped folder.
const BLOCKED = [
  /(^|\/)\.raycast-swift-build\//,
  /(^|\/)compiled_raycast_swift\//,
  /(^|\/)\.build\//,
  /(^|\/)\.swiftpm\//,
];
// Dev-only packages: the glyph builder, the sample renderer and the tests.
const DEV_ONLY = ["@fontsource/space-grotesk", "esbuild", "opentype.js", "vitest"];
const SCRIPTS = {
  build: "ray build",
  dev: "ray develop",
  "fix-lint": "ray lint --fix",
  lint: "ray lint",
  publish: "npx @raycast/api@latest publish",
};

function fail(message) {
  console.error(`export-store: ${message}`);
  process.exit(1);
}

function isMachO(file) {
  const fd = fs.openSync(file, "r");
  const head = Buffer.alloc(4);
  const read = fs.readSync(fd, head, 0, 4, 0);
  fs.closeSync(fd);
  if (read < 4) return false;
  const magic = head.readUInt32BE(0);
  return [0xfeedface, 0xfeedfacf, 0xcefaedfe, 0xcffaedfe, 0xcafebabe, 0xbebafeca].includes(magic);
}

// Start from an empty folder, deleting only one this script made before.
if (fs.existsSync(out)) {
  if (!fs.existsSync(path.join(out, MARK)) && fs.readdirSync(out).length > 0) {
    fail(`${out} exists and was not made by this script; pick another folder or empty it yourself`);
  }
  fs.rmSync(out, { recursive: true, force: true });
}
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, MARK), "Made by scripts/export-store.mjs. Safe to delete.\n");

const tracked = execFileSync("git", ["ls-files", "--", ...FOLDERS], { cwd: root, encoding: "utf8" })
  .split("\n")
  .filter(Boolean);
const list = [...tracked.filter((f) => !BLOCKED.some((re) => re.test(f)))];
for (const file of FILES) {
  if (fs.existsSync(path.join(root, file))) list.push(file);
  else if (REQUIRED.has(file)) fail(`${file} is missing`);
}
if (!list.some((f) => f.startsWith("metadata/"))) console.warn("export-store: no metadata/ screenshots yet");

for (const file of list) {
  const from = path.join(root, file);
  if (!fs.existsSync(from)) continue; // tracked but deleted in the working tree
  const size = fs.statSync(from).size;
  if (size > MAX_BYTES && !file.startsWith("metadata/")) fail(`${file} is ${size} bytes, over 1 MB`);
  if (isMachO(from)) fail(`${file} is a compiled binary`);
  const to = path.join(out, file);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

// package.json: the Store's scripts, no dev-only packages.
const pkgPath = path.join(out, "package.json");
const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
pkg.scripts = SCRIPTS;
for (const name of DEV_ONLY) delete pkg.devDependencies?.[name];
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");

// README.md: the Store's own version. The one at the root is the GitHub page, with a build section the Store refuses.
fs.copyFileSync(path.join(root, "store", "README.md"), path.join(out, "README.md"));

// tsconfig.json: only the extension's own code.
const tsPath = path.join(out, "tsconfig.json");
const ts = JSON.parse(fs.readFileSync(tsPath, "utf8"));
ts.include = ["src/**/*", "raycast-env.d.ts"];
fs.writeFileSync(tsPath, JSON.stringify(ts, null, 2) + "\n");

// Prettier: the generated letter outlines stay as the glyph builder writes them.
fs.writeFileSync(path.join(out, ".prettierignore"), "src/charts/glyph-data.ts\n");

// eslint: nothing of ours left to ignore but build output.
fs.writeFileSync(
  path.join(out, "eslint.config.mjs"),
  'import raycastConfig from "@raycast/eslint-config";\n\nexport default [...raycastConfig.flat(), { ignores: ["dist/**"] }];\n',
);

console.log(`Exported ${list.length} files to ${out}`);
console.log("Next: cd there, npm install (refreshes the lock file), npm run build, npm run lint.");
