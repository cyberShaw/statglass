// Dev only. Draws the GitHub README's pictures from a helper recording, with Statglass's own cards, letters and colors.
// Usage: npm run readme-art -- <recording.jsonl> [output folder, default .github/readme]
// Record with: assets/compiled_raycast_swift/StatglassHelper streamSamples 1000 60 40 > recording.jsonl
// Only cards without process or app names are used, so a recording from your own Mac shares nothing private.
import { mkdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { derive } from "../src/core/derive";
import { type History, record } from "../src/core/history";
import { type Pane, type View, newScales, paneCard, updatePingScale, updateScales } from "../src/core/panes";
import { INTERNET, type PingTrack, ROUTER } from "../src/core/pings";
import { type Sample, type Snapshot, ok } from "../src/core/snapshot";
import { glyphWidth, glyphs } from "../src/charts/svg";
import { type Appearance, accentOf, chartTheme } from "../src/charts/theme";
import { vessel } from "../src/charts/vessel";
import { parseBluetooth } from "../src/parsers/bluetooth";
import { type HelperFacts, parseHelper } from "../src/parsers/helper";
import { parsePorts } from "../src/parsers/ports";
import { parseServices } from "../src/parsers/services";
import { parsePowerExtras } from "../src/parsers/power-extras";

const [file, out = ".github/readme"] = process.argv.slice(2);
if (!file) throw new Error("Usage: npm run readme-art -- <recording.jsonl> [output folder]");
mkdirSync(out, { recursive: true });

// The recording: real readings of this Mac.
let facts: HelperFacts | undefined;
let previous: Sample | undefined;
let last: Snapshot | undefined;
let history: History = {};
for (const line of readFileSync(file, "utf8").split("\n")) {
  const r = parseHelper(line, facts);
  if (!r) continue;
  facts = r.facts;
  last = derive(previous, r.sample, r.sample.at);
  previous = r.sample;
  history = record(history, last);
}
if (!last) throw new Error("No frames in the recording");
const now = last.receivedAt;

// The rest comes from the anonymized test fixtures, so no machine or device of yours appears.
const fixture = (name: string) => readFileSync(join("test/fixtures", name), "utf8");
const energy = parsePowerExtras(fixture("extras-power-mac-m5.txt"));
const services = parseServices(fixture("extras-services-mac.txt"));
const ports = parsePorts(fixture("extras-ports-mac.txt"));
const bluetooth = ok(parseBluetooth(fixture("bluetooth-handmade.json"), "", "")!);
const pings = (): PingTrack[] => {
  const track = (id: string, name: string, host: string, base: number): PingTrack => ({
    id,
    name,
    host,
    points: Array.from({ length: 120 }, (_, i) => ({
      at: now - (119 - i) * 1000,
      value: base + Math.abs(Math.sin(i / 3)) * base * 0.4,
    })),
  });
  return [
    track(INTERNET, "Internet", "1.1.1.1", 14),
    track(ROUTER, "Router", "10.20.30.1", 3),
    track("ssh:build-mac", "build-mac", "build-mac", 6),
    track("ssh:home-server", "home-server", "home-server", 38),
  ];
};

/** One real card as an SVG string, or undefined when that row has nothing to show. */
function cardSvg(pane: Pane, appearance: Appearance): string | undefined {
  const scales = newScales();
  updateScales(scales, history, 0);
  const tracks = pings();
  updatePingScale(scales, tracks, now);
  const view: View = {
    snapshot: last!,
    history,
    scales,
    appearance,
    unit: "c",
    lagMs: 1200,
    bluetooth,
    pings: tracks,
    energy,
    ports,
    services,
  };
  const c = paneCard(pane, view);
  if (!c.ok) return undefined;
  const uri = /\((data:[^?)]+)/.exec(c.value.image(now + 1200))?.[1];
  if (!uri) return undefined;
  const comma = uri.indexOf(",");
  const body = uri.slice(comma + 1);
  return uri.slice(0, comma).endsWith(";base64")
    ? Buffer.from(body, "base64").toString("utf8")
    : decodeURIComponent(body);
}

/** Places a card inside a bigger picture: its own ids get a prefix, so cards never share a gradient or letter. */
let placed = 0;
function place(svg: string, x: number, y: number, scale: number): { svg: string; w: number; h: number } {
  const p = `c${placed++}`;
  const w = Number(/width="([\d.]+)"/.exec(svg)![1]);
  const h = Number(/height="([\d.]+)"/.exec(svg)![1]);
  const inner = svg
    .replace(/id="([^"]+)"/g, `id="${p}$1"`)
    .replace(/url\(#([^)]+)\)/g, `url(#${p}$1)`)
    .replace(/href="#([^"]+)"/g, `href="#${p}$1"`)
    .replace(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="[\d.]+" height="[\d.]+"/, "<svg");
  const sw = w * scale;
  const sh = h * scale;
  return { svg: inner.replace(/^<svg/, `<svg x="${x}" y="${y}" width="${sw}" height="${sh}"`), w: sw, h: sh };
}

/**
 * What goes under a placed card: a soft shadow (offset rounded rectangles; GitHub drops filters) and a solid backing,
 * because the cards are see-through glass and would show the card behind them.
 */
const under = (x: number, y: number, w: number, h: number, p: Palette, dark: boolean, scale = 1) =>
  [0, 1, 2]
    .map(
      (i) =>
        `<rect x="${x - 2 - i * 3}" y="${y + 6 + i * 4}" width="${w + 4 + i * 6}" height="${h + 2 + i * 4}" rx="${22 + i * 3}" fill="#000" opacity="${(dark ? 0.18 : 0.05) / (i + 1)}"/>`,
    )
    .join("") + `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${18 * scale}" fill="${p.card}"/>`;

type Palette = { bg: string; fg: string; muted: string; hairline: string; chip: string; card: string };
const PALETTE: Record<Appearance, Palette> = {
  dark: { bg: "#15171C", fg: "#F2F4F8", muted: "#9AA3B2", hairline: "#2A2E37", chip: "#1E2128", card: "#1B1D23" },
  light: { bg: "#F2F4F8", fg: "#15171C", muted: "#5A6273", hairline: "#D9DEE7", chip: "#FFFFFF", card: "#E9ECF2" },
};

const frame = (w: number, h: number, title: string, desc: string, p: Palette, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="t d" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"><title id="t">${title}</title><desc id="d">${desc}</desc><rect width="${w}" height="${h}" rx="28" fill="${p.bg}"/><rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="27.5" fill="none" stroke="${p.hairline}"/>${body}</svg>\n`;

/** A rounded label, drawn in the cards' own letters. */
function chip(x: number, y: number, label: string, p: Palette, dot?: string): { svg: string; w: number } {
  const size = 19;
  const textW = glyphWidth(label, size, "regular");
  const w = textW + (dot ? 50 : 36);
  const svg =
    `<rect x="${x}" y="${y}" width="${w}" height="40" rx="20" fill="${p.chip}" stroke="${p.hairline}"/>` +
    (dot ? `<circle cx="${x + 22}" cy="${y + 20}" r="5" fill="${dot}"/>` : "") +
    glyphs(label, x + (dot ? 36 : 18), y + 26.5, size, p.fg, { weight: "regular" });
  return { svg, w };
}

function hero(appearance: Appearance): string {
  const p = PALETTE[appearance];
  const dark = appearance === "dark";
  const t = chartTheme(appearance, "memory");
  const W = 1200;
  const H = 500;
  let body = "";

  // Identity: the glass vessel and the name.
  body += vessel(t, 64, 58, 46, 62, { id: "logo", level: 0.62, color: accentOf("memory", appearance) });
  body += glyphs("RAYCAST EXTENSION FOR MAC", 128, 98, 17, p.muted, { weight: "medium", tracking: 2.2 });
  body += glyphs("Statglass", 60, 214, 96, p.fg, { weight: "medium", tracking: -1.5 });

  // The promise, in two lines.
  body += glyphs("Live stats, history and alerts", 64, 278, 31, p.fg, { weight: "regular" });
  body += glyphs("for this Mac and every machine", 64, 318, 31, p.fg, { weight: "regular" });
  body += glyphs("you reach over SSH.", 64, 358, 31, p.fg, { weight: "regular" });

  // What makes it different, as plain facts.
  let x = 64;
  const row1: [string, string?][] = [
    ["Linux and macOS", accentOf("cpu", appearance)],
    ["No agent", accentOf("memory", appearance)],
    ["No account", accentOf("network", appearance)],
  ];
  for (const [label, dot] of row1) {
    const c = chip(x, 404, label, p, dot);
    body += c.svg;
    x += c.w + 10;
  }

  // Proof: real cards from this Mac, stacked like the Dashboard's detail pane.
  const stack: [Pane, number, number][] = [
    ["memory", 680, 30],
    ["gpu", 680, 112],
    ["cpu", 680, 194],
  ];
  for (const [pane, cx, cy] of stack) {
    const svg = cardSvg(pane, appearance);
    if (!svg) continue;
    const c = place(svg, cx, cy, 1);
    body += under(cx, cy, c.w, c.h, p, dark) + c.svg;
  }
  return frame(
    W,
    H,
    "Statglass",
    "Statglass, a Raycast extension: live stats, history and alerts for this Mac and every machine you reach over SSH. Shown beside real CPU, GPU and memory cards from a Mac.",
    p,
    body,
  );
}

function rows(appearance: Appearance): string {
  const p = PALETTE[appearance];
  const dark = appearance === "dark";
  const W = 1200;
  const cols = [56, 620];
  const scale = 524 / 440;
  const cells: [Pane, string][][] = [
    [
      ["overview", "The worst problem first"],
      ["network", "Who uses the network"],
    ],
    [
      ["power", "Watts, battery and charger"],
      ["ping", "Router, internet and your machines"],
    ],
    [
      ["bluetooth", "Bluetooth batteries"],
      ["services", "Failed services, ports and containers"],
    ],
  ];
  let body = "";
  let y0 = 44;
  for (const row of cells) {
    let bottom = y0;
    row.forEach(([pane, caption], c) => {
      const svg = cardSvg(pane, appearance);
      if (!svg) return;
      body += glyphs(caption, cols[c] + 4, y0 + 24, 24, p.fg, { weight: "medium" });
      const card = place(svg, cols[c], y0 + 46, scale);
      body += under(cols[c], y0 + 46, card.w, card.h, p, dark, scale) + card.svg;
      bottom = Math.max(bottom, y0 + 46 + card.h);
    });
    y0 = bottom + 44;
  }
  const H = Math.round(y0);
  return frame(
    W,
    H,
    "Dashboard rows",
    "Six Statglass cards: an overview naming the worst problem first, network traffic, power and charger, ping to the router, the internet and saved machines, Bluetooth batteries, and failed services.",
    p,
    body,
  );
}

for (const appearance of ["dark", "light"] as const) {
  placed = 0;
  writeFileSync(join(out, `hero-${appearance}.svg`), hero(appearance));
  placed = 0;
  writeFileSync(join(out, `rows-${appearance}.svg`), rows(appearance));
}
console.log(`Wrote the README pictures to ${out}`);
