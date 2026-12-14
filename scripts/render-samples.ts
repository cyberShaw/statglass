// Dev only. Draws every card from a helper recording to one HTML page, to look at them outside a launcher.
// Usage: npm run samples -- <recording.jsonl> <output folder>
// Record with: scripts/helper-dev.sh /tmp/helper && /tmp/helper 1000 60 40 > recording.jsonl
import { readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { derive } from "../src/core/derive";
import { type History, record } from "../src/core/history";
import { PANES, type View, newScales, paneCard, updateScales } from "../src/core/panes";
import { type Sample, type Snapshot, ok } from "../src/core/snapshot";
import { type HelperFacts, parseHelper } from "../src/parsers/helper";

const [file, out] = process.argv.slice(2);
let facts: HelperFacts | undefined;
let previous: Sample | undefined;
let last: Snapshot | undefined;
let history: History = {};
let rough: History = {};

/** Made-up trouble, to check the status styling. */
function trouble(s: Snapshot, i: number): Snapshot {
  const wave = Math.abs(Math.sin(i / 5));
  return {
    ...s,
    cpu: s.cpu.ok
      ? ok({
          ...s.cpu.value,
          usage: 97 + wave * 2,
          user: 74,
          system: 23,
          cores: s.cpu.value.cores.map((c) => ({ ...c, usage: 99 - wave * 9 })),
        })
      : s.cpu,
    memory: s.memory.ok
      ? ok({
          ...s.memory.value,
          pressure: "critical",
          used: s.memory.value.total * 0.96,
          available: s.memory.value.total * 0.04,
          compressed: s.memory.value.total * 0.4,
        })
      : s.memory,
    volumes: ok([
      { mount: "/", name: "Macintosh HD", total: 494e9, used: 486e9, available: 8e9 },
      {
        mount: "/Volumes/Archive",
        name: "Archive with a rather long name",
        total: 4e12,
        used: 2.1e12,
        available: 1.9e12,
      },
    ]),
    battery: ok({
      percent: 9,
      charging: false,
      onAc: false,
      minutesToEmpty: 22,
      healthPercent: 81,
      cycles: 912,
      watts: -24,
    }),
    power: ok({ systemWatts: 31, cpuWatts: 18 + wave * 4, gpuWatts: 6 * wave }),
    temperatures: ok([
      { name: "Super core 1", group: "cpu", celsius: 101 + wave },
      { name: "Super core 2", group: "cpu", celsius: 94 },
      { name: "GPU 1", group: "gpu", celsius: 80 + 5 * wave },
      { name: "Storage", group: "storage", celsius: 51 },
    ]),
    fans: ok([
      { name: "Left fan", rpm: 5400, max: 6800 },
      { name: "Right fan", rpm: 0, max: 6800 },
    ]),
    net: ok({ rx: 84e6 * wave, tx: 12e6, interfaces: [] }),
    diskIo: ok({ read: 2.1e9 * wave, write: 340e6, devices: [] }),
  };
}

let i = 0;
let bad: Snapshot | undefined;
for (const line of readFileSync(file, "utf8").split("\n")) {
  const r = parseHelper(line, facts);
  if (!r) continue;
  facts = r.facts;
  last = derive(previous, r.sample, r.sample.at);
  previous = r.sample;
  history = record(history, last);
  bad = trouble(last, i++);
  rough = record(rough, bad);
}
if (!last || !bad) throw new Error("No frames in the recording");

const page = (appearance: "light" | "dark") => {
  const column = (snapshot: Snapshot, h: History) => {
    const scales = newScales();
    updateScales(scales, h, 0);
    const view: View = { snapshot, history: h, scales, appearance, unit: "c", lagMs: 1200 };
    return PANES.map((pane) => {
      const c = paneCard(pane, view);
      if (!c.ok) return pane === "system" ? "" : `<p>${pane}: ${c.reason}</p>`;
      if (appearance === "light") console.log(c.value.alt);
      const src = /\((data:[^?)]+)/.exec(c.value.image(snapshot.receivedAt + 1200))?.[1];
      return `<img src="${src}" width="440">`;
    }).join("");
  };
  return `<section class="${appearance}">${column(last!, history)}</section><section class="${appearance}">${column(bad!, rough)}</section>`;
};
writeFileSync(
  join(out, "cards.html"),
  `<!doctype html><style>body{margin:0;display:flex;font:13px system-ui}section{width:470px;padding:15px;display:flex;flex-direction:column;gap:14px}.light{background:#eef0f4}.dark{background:#1d1f25;color:#ccc}</style>${page("light")}${page("dark")}`,
);
