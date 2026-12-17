#!/usr/bin/env node
// Brings changes made to Statglass in the Raycast Store's repo (raycast/extensions, extensions/<name>) back into this
// repo: the changelog date Raycast fills in on merge, edits by Raycast staff, and pull requests other people opened
// there.
//
//   npm run sync-store              show what the Store changed (exit code 1 when there is something to bring back)
//   npm run sync-store -- --apply   bring those changes into this repo and record the Store commit in
//                                   store/upstream.json; then review with git diff and commit
//
// It compares three versions of each file: the base (what the Store had at the last sync, from store/upstream.json,
// or else what the last `npm run publish` sent, from the Store folder's publish tag), the Store's version now, and a
// fresh export of this repo. Only files the Store changed since the base are touched. A file both sides changed, or
// one the export rewrites (package.json, tsconfig.json, the generated configs), is printed as a diff for you to carry
// over by hand. Set GITHUB_TOKEN for a higher GitHub API rate limit; STATGLASS_STORE names the Store folder if it is
// not ../statglass-store.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const APPLY = process.argv.includes("--apply");
const NAME = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).name;
const REPO = "raycast/extensions";
const RECORD = path.join(root, "store", "upstream.json");
const record = fs.existsSync(RECORD) ? JSON.parse(fs.readFileSync(RECORD, "utf8")) : null;
// The Store folder is usually named after the package; store/upstream.json can say otherwise.
// STATGLASS_SYNC_DIR: only for testing this script against another extension.
const DIR = process.env.STATGLASS_SYNC_DIR ?? record?.path ?? `extensions/${NAME}`;
const STORE_FOLDER = path.resolve(process.env.STATGLASS_STORE ?? path.join(root, "..", "statglass-store"));

// Where a Store file lives in this repo. null: the export rewrites or generates it, so it is carried over by hand.
const MANUAL = new Set(["package.json", "package-lock.json", "tsconfig.json", "eslint.config.mjs", ".prettierignore"]);
function home(file) {
  if (MANUAL.has(file)) return null;
  if (file === "README.md") return "store/README.md";
  return file;
}

async function api(url) {
  const headers = { Accept: "application/vnd.github+json", "User-Agent": "statglass-sync-store" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const response = await fetch(`https://api.github.com/${url}`, { headers });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`GitHub API ${url}: ${response.status} ${await response.text()}`);
  return response.json();
}

// The Store folder's files at one commit of raycast/extensions, as path → Buffer.
async function storeAt(commit) {
  const tree = await api(`repos/${REPO}/git/trees/${commit}:${DIR}?recursive=1`);
  if (!tree) return null;
  if (tree.truncated) throw new Error("the Store folder listing came back truncated");
  const files = new Map();
  for (const entry of tree.tree.filter((e) => e.type === "blob")) {
    const url = `https://raw.githubusercontent.com/${REPO}/${commit}/${DIR}/${entry.path.split("/").map(encodeURIComponent).join("/")}`;
    const response = await fetch(url, { headers: { "User-Agent": "statglass-sync-store" } });
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    files.set(entry.path, Buffer.from(await response.arrayBuffer()));
  }
  return files;
}

// The files the last `npm run publish` sent, from the publish tag in the Store folder.
function publishedFiles() {
  if (!fs.existsSync(path.join(STORE_FOLDER, ".git"))) return null;
  const git = (...argv) =>
    execFileSync("git", argv, { cwd: STORE_FOLDER, maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] });
  const tag = String(git("tag", "-l", "__raycast_latest_publish_*"))
    .trim()
    .split("\n")
    .filter(Boolean)[0];
  if (!tag) return null;
  const files = new Map();
  for (const file of String(git("ls-tree", "-r", "--name-only", tag))
    .split("\n")
    .filter(Boolean)) {
    files.set(file, git("show", `${tag}:${file}`));
  }
  return { tag, files };
}

function readTree(dir, base = dir, files = new Map()) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".statglass-export" || entry.name === ".DS_Store") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) readTree(full, base, files);
    else files.set(path.relative(base, full), fs.readFileSync(full));
  }
  return files;
}

function equal(a, b) {
  if (!a || !b) return a === b; // both missing
  return a.equals(b);
}

function diff(label, a, b) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "statglass-diff-"));
  try {
    const left = path.join(work, "ours");
    const right = path.join(work, "store");
    fs.writeFileSync(left, a ?? "");
    fs.writeFileSync(right, b ?? "");
    execFileSync("git", ["diff", "--no-index", "--no-color", "--", left, right], { encoding: "utf8" });
    return "";
  } catch (error) {
    return String(error.stdout)
      .replaceAll(path.join(work, "ours"), `ours/${label}`)
      .replaceAll(path.join(work, "store"), `store/${label}`);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

const commits = await api(`repos/${REPO}/commits?path=${encodeURIComponent(DIR)}&per_page=1`);
if (!commits?.length) {
  console.log(`${REPO} has no ${DIR} yet: nothing to sync.`);
  process.exit(0);
}
const latest = commits[0];
console.log(
  `Store now: ${REPO}@${latest.sha.slice(0, 7)} (${latest.commit.committer.date.slice(0, 10)}) "${latest.commit.message.split("\n")[0]}"`,
);

const theirs = await storeAt(latest.sha);
if (!theirs) throw new Error(`${DIR} is missing at ${latest.sha}`);

let base = null;
// STATGLASS_SYNC_BASE: only for testing, a raycast/extensions commit to use as the base.
const baseCommit = process.env.STATGLASS_SYNC_BASE ?? record?.commit;
if (baseCommit) {
  base = await storeAt(baseCommit);
  console.log(`Base: the last sync, ${REPO}@${baseCommit.slice(0, 7)} (store/upstream.json)`);
}
if (!base) {
  const published = publishedFiles();
  if (published) {
    base = published.files;
    console.log(`Base: the last publish, tag ${published.tag} in ${STORE_FOLDER}`);
  }
}
if (!base) {
  console.error(
    "No base to compare with: no store/upstream.json and no publish tag in the Store folder. Without one, a file you " +
      "changed here since the last publish looks like a Store change. Compare by hand, or set STATGLASS_STORE.",
  );
  process.exit(2);
}

const work = fs.mkdtempSync(path.join(os.tmpdir(), "statglass-sync-"));
let ours;
try {
  execFileSync("node", [path.join(root, "scripts", "export-store.mjs"), path.join(work, "export"), "--plain"], {
    stdio: "ignore",
  });
  ours = readTree(path.join(work, "export"));
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}

const apply = []; // [file, Buffer | null]: the Store's version, or null for a deletion
const byHand = [];
for (const file of new Set([...base.keys(), ...theirs.keys(), ...ours.keys()])) {
  const b = base.get(file);
  const t = theirs.get(file);
  const o = ours.get(file);
  if (equal(t, b) || equal(t, o)) continue; // the Store did not change it, or we already have its version
  if (!home(file) || !equal(o, b)) byHand.push(file);
  else apply.push([file, t ?? null]);
}

if (!apply.length && !byHand.length) console.log("Nothing to bring back: this repo already has every Store change.");
for (const [file, content] of apply) console.log(`  ${content ? "changed" : "deleted"} in the Store   ${home(file)}`);
for (const file of byHand) console.log(`  by hand              ${file}${home(file) ? " (changed on both sides)" : ""}`);
const MAX_LINES = 60;
for (const file of byHand) {
  const lines = diff(file, ours.get(file), theirs.get(file)).split("\n");
  const more = lines.length > MAX_LINES ? `\n… ${lines.length - MAX_LINES} more lines` : "";
  console.log(
    `\n${file}: carry over what matters from the Store's version:\n${lines.slice(0, MAX_LINES).join("\n")}${more}`,
  );
}

if (APPLY) {
  for (const [file, content] of apply) {
    const to = path.join(root, home(file));
    if (content) {
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.writeFileSync(to, content);
    } else fs.rmSync(to, { force: true });
  }
  fs.writeFileSync(
    RECORD,
    JSON.stringify({ repo: REPO, path: DIR, commit: latest.sha, date: latest.commit.committer.date }, null, 2) + "\n",
  );
  console.log(`\nApplied ${apply.length} file(s) and recorded the Store commit in store/upstream.json.`);
  if (byHand.length) console.log(`Carry over the ${byHand.length} file(s) above by hand.`);
  console.log('Review with git diff, then commit as "chore(store): bring back changes from raycast/extensions".');
} else if (apply.length || byHand.length) {
  console.log("\nRun npm run sync-store -- --apply to bring these changes into this repo.");
  process.exitCode = 1;
} else if (record?.commit !== latest.sha) {
  console.log("Run npm run sync-store -- --apply to record the new Store commit.");
  process.exitCode = 1;
}
