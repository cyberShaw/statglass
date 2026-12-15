// Dev only. Draws every card from a helper recording to one HTML page, to look at them outside a launcher.
// Usage: npm run samples -- <recording.jsonl> <output folder>
// Record with: scripts/helper-dev.sh /tmp/helper && /tmp/helper 1000 60 40 > recording.jsonl
import { readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { derive } from "../src/core/derive";
import { type History, record } from "../src/core/history";
import { blockedCard, emptyArt, helperCard, missingCard } from "../src/charts/notice";
import { chartTheme } from "../src/charts/theme";
import { PANES, type View, newScales, paneCard, paneList, updatePingScale, updateScales } from "../src/core/panes";
import type { PingTrack } from "../src/core/pings";
import { type Sample, type Snapshot, ok } from "../src/core/snapshot";
import { parseBluetooth } from "../src/parsers/bluetooth";
import { parseNetworkInfo } from "../src/parsers/network-info";
import { parsePowerExtras } from "../src/parsers/power-extras";
import { parsePorts } from "../src/parsers/ports";
import { parseServices } from "../src/parsers/services";
import { type HelperFacts, parseHelper } from "../src/parsers/helper";

const [file, out] = process.argv.slice(2);
const energy = parsePowerExtras(readFileSync("test/fixtures/extras-power-mac-m5.txt", "utf8"));
const services = parseServices(readFileSync("test/fixtures/extras-services-mac.txt", "utf8"));
const ports = parsePorts(readFileSync("test/fixtures/extras-ports-mac.txt", "utf8"));
const lan = parseNetworkInfo(readFileSync("test/fixtures/extras-network-mac.txt", "utf8"));
const bluetooth = ok(parseBluetooth(readFileSync("test/fixtures/bluetooth-handmade.json", "utf8"), "", "")!);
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

/** Made up: steady, or with losses and a slow answer. */
function pings(end: number, rough: boolean): PingTrack[] {
  const track = (
    id: string,
    name: string,
    host: string,
    ms: number,
    lose: number[] = [],
    note?: string,
  ): PingTrack => ({
    id,
    name,
    host,
    note,
    points: note
      ? []
      : Array.from({ length: 110 }, (_, k) => ({
          at: end - (109 - k) * 1000,
          value: lose.includes(k % 30)
            ? undefined
            : ms * (1 + 0.25 * Math.sin(k * 1.7) + (rough && k % 37 === 0 ? 8 : 0)),
        })),
  });
  return [
    track("internet", "Internet", "1.1.1.1", 14, rough ? [4, 5, 6, 21] : []),
    track("router", "Router", "10.20.30.1", 3),
    track("a", "build-mac", "box", 6.2),
    track("b", "build-server", "box", 41, [3]),
    track("c", "behind-a-gate", "box", 0, [], "Reached through another machine"),
  ];
}
const publicIp = {
  service: "cloudflare" as const,
  ip: {
    service: "cloudflare" as const,
    at: 0,
    network: "",
    v4: "203.0.113.94",
    v6: "2001:db8:85a3:8d3a:1319:8a2e:c370:7348",
    country: "IN",
  },
};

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

/** Raycast's detail pane at its normal size: 465 px wide, about 367 px of it visible below the search field. */
const frame = (cards: ({ image: (now: number) => string } | undefined)[], now: number) =>
  `<div class="pane">${cards
    .map((c) => /\((data:[^?)]+)/.exec(c?.image(now) ?? "")?.[1])
    .filter(Boolean)
    .map((src) => `<img src="${src}">`)
    .join("")}</div>`;

const page = (appearance: "light" | "dark") => {
  const column = (snapshot: Snapshot, h: History) => {
    const scales = newScales();
    updateScales(scales, h, 0);
    const tracks = pings(snapshot.receivedAt, h === rough);
    updatePingScale(scales, tracks, snapshot.receivedAt);
    const view: View = {
      snapshot,
      history: h,
      scales,
      appearance,
      unit: "c",
      lagMs: 1200,
      bluetooth,
      pings: tracks,
      publicIp,
      lan,
      energy,
      ports,
      services,
    };
    return PANES.map((pane) => {
      const c = paneCard(pane, view);
      const list = paneList(pane, view);
      if (appearance === "light") console.log(c.ok ? c.value.alt : c.reason, list?.alt ?? "");
      return frame([c.ok ? c.value : undefined, list], snapshot.receivedAt + 1200);
    }).join("");
  };
  const t = chartTheme(appearance);
  const notices = [
    helperCard(t, { machine: "build-mac", update: false }),
    helperCard(t, { machine: "a-machine-with-a-very-long-name", update: true }),
    missingCard(t, "Not reported by this machine"),
    blockedCard(t, {
      kind: "problem",
      title: "Machine name not found",
      advice: "Check the name, then try again when this Mac is online or awake.",
    }),
    blockedCard(t, {
      kind: "approval",
      title: "build-mac needs your approval",
      advice: "Tailscale asks you to confirm this connection in your browser.",
    }),
    blockedCard(t, {
      kind: "helper",
      title: "Sorting by Disk needs the helper",
      advice: "The commands built into build-mac do not say how much each process uses. The helper does.",
    }),
  ].map((c) => frame([c], 0));
  const art = (["waiting", "problem", "approval"] as const).map((k) => `<img src="${emptyArt(appearance, k)}">`);
  return `<section class="${appearance}">${notices.join("")}${art.join("")}</section><section class="${appearance}">${column(last!, history)}</section><section class="${appearance}">${column(bad!, rough)}</section>`;
};
writeFileSync(
  join(out, "cards.html"),
  `<!doctype html><style>body{margin:0;display:flex;font:13px system-ui}section{width:465px;padding:15px;display:flex;flex-direction:column;gap:14px}.pane{height:335px;padding:16px;overflow:hidden;outline:1px solid #8886}.pane img{display:block;width:433px;margin-bottom:8px}.light{background:#eef0f4}.dark{background:#1d1f25;color:#ccc}</style>${page("light")}${page("dark")}`,
);
