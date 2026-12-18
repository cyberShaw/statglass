#!/usr/bin/env node
// Makes a clean copy of the extension for the Raycast Store: no tests, docs, agent files, spike, post-launch code,
// dev scripts or binaries.
//
//   node scripts/export-store.mjs [folder] [--force]   the Store folder (default ../statglass-store), kept as its own
//                                                      git repo, so `npm run publish` can tag each publish and
//                                                      `pull-contributions` can merge Raycast's changes into it
//   node scripts/export-store.mjs [folder] --plain     a throwaway copy without git (CI, sync-store)
//
// Each export replaces the folder's files but keeps .git and node_modules, and commits the result as "export: <sha>".
// If the folder holds changes that did not come from an export (a pull-contributions merge), the export stops rather
// than undo them: bring them into this repo first with `npm run sync-store -- --apply`, then export with --force.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith("--")));
const out = path.resolve(args.find((a) => !a.startsWith("--")) ?? path.join(root, "..", "statglass-store"));
const PLAIN = flags.has("--plain");
const FORCE = flags.has("--force");
const MARK = ".statglass-export"; // plain copies: at the top; git copies: inside .git, so it is never published
const MAX_BYTES = 1024 * 1024;
// Kept in the Store folder between exports, and never published (`ray publish` skips them too).
const KEEP = new Set([
  ".git",
  "node_modules",
  "dist",
  "raycast-env.d.ts",
  ".raycast-swift-build",
  "compiled_raycast_swift",
  ".DS_Store",
]);
// Build output the Swift build leaves inside shipped folders: kept, ignored and never shipped, at any depth.
const BUILD_DIRS = new Set([".raycast-swift-build", "compiled_raycast_swift", ".build", ".swiftpm"]);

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
  // No LICENSE: raycast/extensions keeps one MIT license for every extension and refuses copies.
  "THIRD_PARTY_NOTICES.md",
];
const REQUIRED = new Set(["package.json", "README.md", "CHANGELOG.md"]);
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

class ExportError extends Error {}

function fail(message) {
  throw new ExportError(message);
}

function git(cwd, ...argv) {
  return execFileSync("git", argv, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

function gitOr(cwd, fallback, ...argv) {
  try {
    return git(cwd, ...argv);
  } catch {
    return fallback;
  }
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

// Every file in a folder, as relative paths, leaving out what KEEP names at the top and build output anywhere.
function walk(dir, base = dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (dir === base && KEEP.has(entry.name)) continue;
    if (entry.name === ".DS_Store" || (entry.isDirectory() && BUILD_DIRS.has(entry.name))) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full, base));
    else files.push(path.relative(base, full));
  }
  return files.sort();
}

function same(a, b) {
  return fs.existsSync(a) && fs.existsSync(b) && fs.readFileSync(a).equals(fs.readFileSync(b));
}

// 1. Build the export in a staging folder.
function stage(to) {
  const tracked = execFileSync("git", ["ls-files", "--", ...FOLDERS], { cwd: root, encoding: "utf8" })
    .split("\n")
    .filter(Boolean);
  const list = [...tracked.filter((f) => !BLOCKED.some((re) => re.test(f)))];
  for (const file of FILES) {
    if (fs.existsSync(path.join(root, file))) list.push(file);
    else if (REQUIRED.has(file)) fail(`${file} is missing`);
  }
  if (!fs.existsSync(path.join(root, "store", "README.md"))) fail("store/README.md is missing");
  if (!list.some((f) => f.startsWith("metadata/"))) console.warn("export-store: no metadata/ screenshots yet");

  for (const file of list) {
    const from = path.join(root, file);
    if (!fs.existsSync(from)) continue; // tracked but deleted in the working tree
    const size = fs.statSync(from).size;
    if (size > MAX_BYTES && !file.startsWith("metadata/")) fail(`${file} is ${size} bytes, over 1 MB`);
    if (isMachO(from)) fail(`${file} is a compiled binary`);
    const dest = path.join(to, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(from, dest);
  }

  // package.json: the Store's scripts, no dev-only packages.
  const pkgPath = path.join(to, "package.json");
  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
  pkg.scripts = SCRIPTS;
  for (const name of DEV_ONLY) delete pkg.devDependencies?.[name];
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");
  // package-lock.json: drop the dev-only packages too, so `npm install` there leaves it as it is.
  execFileSync("npm", ["install", "--package-lock-only", "--ignore-scripts", "--no-audit", "--no-fund"], {
    cwd: to,
    stdio: ["ignore", "ignore", "inherit"],
  });

  // README.md: the Store's own version. The one at the root is the GitHub page, with a build section the Store refuses.
  fs.copyFileSync(path.join(root, "store", "README.md"), path.join(to, "README.md"));

  // tsconfig.json: only the extension's own code.
  const tsPath = path.join(to, "tsconfig.json");
  const ts = JSON.parse(fs.readFileSync(tsPath, "utf8"));
  ts.include = ["src/**/*", "raycast-env.d.ts"];
  fs.writeFileSync(tsPath, JSON.stringify(ts, null, 2) + "\n");

  // Prettier: the generated letter outlines stay as the glyph builder writes them.
  fs.writeFileSync(path.join(to, ".prettierignore"), "src/charts/glyph-data.ts\n");

  // eslint: nothing of ours left to ignore but build output.
  fs.writeFileSync(
    path.join(to, "eslint.config.mjs"),
    'import raycastConfig from "@raycast/eslint-config";\n\nexport default [...raycastConfig.flat(), { ignores: ["dist/**"] }];\n',
  );
  return list.length;
}

// A throwaway copy: start from an empty folder, deleting only one this script made before.
function exportPlain(staging, count) {
  if (fs.existsSync(out)) {
    if (!fs.existsSync(path.join(out, MARK)) && fs.readdirSync(out).length > 0) {
      fail(`${out} exists and was not made by this script; pick another folder or empty it yourself`);
    }
    fs.rmSync(out, { recursive: true, force: true });
  }
  fs.cpSync(staging, out, { recursive: true });
  fs.writeFileSync(path.join(out, MARK), "Made by scripts/export-store.mjs. Safe to delete.\n");
  console.log(`Exported ${count} files to ${out}`);
  console.log("Next: cd there, npm install (refreshes the lock file), npm run build, npm run lint.");
}

// The Store folder: its own git repo, updated in place.
function exportGit(staging, count) {
  const ours = fs.existsSync(path.join(out, ".git", MARK));
  const oldPlain = fs.existsSync(path.join(out, MARK)) && !fs.existsSync(path.join(out, ".git"));
  if (fs.existsSync(out) && !ours) {
    if (oldPlain) fs.rmSync(out, { recursive: true, force: true });
    else if (fs.readdirSync(out).length > 0) {
      fail(`${out} exists and was not made by this script; pick another folder or empty it yourself`);
    }
  }
  if (!fs.existsSync(path.join(out, ".git"))) {
    fs.mkdirSync(out, { recursive: true });
    git(out, "init", "-q", "-b", "main");
    fs.writeFileSync(path.join(out, ".git", MARK), "Made by scripts/export-store.mjs.\n");
  }
  // Ignored here without a .gitignore, which `ray publish` would copy into the Store. Added to folders made
  // by older versions of this script too.
  const excludePath = path.join(out, ".git", "info", "exclude");
  const exclude = fs.existsSync(excludePath) ? fs.readFileSync(excludePath, "utf8").split("\n") : [];
  const wanted = [
    ...[...KEEP].filter((k) => k !== ".git").map((k) => `/${k}`),
    ".DS_Store",
    ...[...BUILD_DIRS].map((d) => `${d}/`),
  ].filter((line) => !exclude.includes(line));
  if (wanted.length) fs.appendFileSync(excludePath, wanted.join("\n") + "\n");

  if (git(out, "status", "--porcelain")) fail(`${out} has uncommitted changes; commit or discard them first`);

  const now = walk(out);
  const next = walk(staging);
  const removed = now.filter((f) => !next.includes(f));
  const changed = next.filter((f) => !same(path.join(staging, f), path.join(out, f)));

  // Changes that came from somewhere else (a pull-contributions merge) would be undone: stop and say which.
  const head = gitOr(out, "", "log", "-1", "--format=%s");
  if (head && !head.startsWith("export:") && !FORCE && (removed.length || changed.length)) {
    const files = [...changed, ...removed].map((f) => `  ${f}`).join("\n");
    fail(
      `the last commit in ${out} ("${head}") is not an export, and this export would change:\n${files}\n` +
        "Bring Raycast's changes into this repo first (npm run sync-store -- --apply, then commit), " +
        "and export again with --force.",
    );
  }

  for (const file of removed) fs.rmSync(path.join(out, file));
  for (const file of changed) {
    fs.mkdirSync(path.dirname(path.join(out, file)), { recursive: true });
    fs.copyFileSync(path.join(staging, file), path.join(out, file));
  }
  // Empty folders left behind by removed files.
  for (const file of removed) {
    let dir = path.dirname(path.join(out, file));
    while (dir !== out && fs.existsSync(dir) && fs.readdirSync(dir).length === 0) {
      fs.rmdirSync(dir);
      dir = path.dirname(dir);
    }
  }

  git(out, "add", "-A");
  if (!git(out, "status", "--porcelain")) {
    console.log(`Nothing changed: ${out} already matches this repo (${count} files).`);
    return;
  }
  const sha = git(root, "rev-parse", "--short", "HEAD");
  const dirty = git(root, "status", "--porcelain") ? " (with uncommitted changes)" : "";
  const identity = gitOr(out, "", "config", "user.email")
    ? []
    : ["-c", "user.name=Statglass export", "-c", "user.email=export@statglass.invalid"];
  execFileSync("git", [...identity, "commit", "-q", "-m", `export: ${sha}${dirty}`], { cwd: out });
  console.log(`Exported ${count} files to ${out} (${changed.length} changed, ${removed.length} removed).`);
  console.log("Next: cd there, npm install, npm run build, npm run lint, then npm run publish.");
}

const staging = fs.mkdtempSync(path.join(os.tmpdir(), "statglass-export-"));
try {
  for (const flag of flags) if (!["--plain", "--force"].includes(flag)) fail(`unknown option ${flag}`);
  const count = stage(staging);
  if (PLAIN) exportPlain(staging, count);
  else exportGit(staging, count);
} catch (error) {
  if (!(error instanceof ExportError)) throw error;
  console.error(`export-store: ${error.message}`);
  process.exitCode = 1;
} finally {
  fs.rmSync(staging, { recursive: true, force: true });
}
