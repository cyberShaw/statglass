// The CPU card: how busy, for how long, and which cores. Pure.
import { percent } from "../core/format";
import type { Cluster, Cpu } from "../core/snapshot";
import type { Reading as Point } from "./scroll";
import { doc, f, glassPanel, glyphWidth, glyphs, mdImage, text } from "./svg";
import { type ChartTheme, type Level, LEVEL_WORD, levelColor } from "./theme";
import { timeline } from "./timeline";
import { vessel } from "./vessel";

/** Matches the detail pane's width, so text shows at the size it was drawn. */
export const CARD_W = 440;
const PAD = 20;

export type CpuCard = {
  cpu: Cpu;
  history: Point[];
  now: number;
  lagMs: number;
  /** From sustained use, never from one reading: a short burst to 100% is normal. */
  level: Level;
  /** Up to two readings for the top right, such as temperature and clock speed. */
  facts?: { label: string; value: string }[];
};

const CLUSTER_WORD: Record<Cluster, string> = {
  super: "Super",
  performance: "Performance",
  efficiency: "Efficiency",
};

function statusPill(t: ChartTheme, x: number, y: number, word: string, color: string): string {
  const w = glyphWidth(word, 12, "medium") + 30;
  return `<rect x="${f(x)}" y="${y}" width="${f(w)}" height="22" rx="11" fill="${color}" fill-opacity="0.18"/><circle cx="${f(x + 13)}" cy="${y + 11}" r="4" fill="${color}"/>${glyphs(word, x + 22, y + 15.5, 12, t.fg, { weight: "medium" })}`;
}

/**
 * One column per core on a scale of 0 to 100, grouped by kind. Always the metric's own color: a busy core is doing its
 * job, so it is never drawn as a warning.
 */
function cores(t: ChartTheme, x: number, y: number, w: number, h: number, cpu: Cpu): string {
  const order: (Cluster | undefined)[] = ["super", "performance", "efficiency", undefined];
  const groups = order
    .map((cluster) => ({ cluster, list: cpu.cores.filter((c) => c.cluster === cluster) }))
    .filter((g) => g.list.length);
  if (!groups.length) return "";
  const n = cpu.cores.length;
  const groupGap = 28;
  const gap = n > 24 ? 2 : 6;
  // Columns fill the row edge to edge, so they line up with the chart above.
  const bar = (w - groupGap * (groups.length - 1) - gap * (n - groups.length)) / n;
  const colH = h - 20;
  let cx = x;
  return groups
    .map((g) => {
      const bars = g.list
        .map((c, i) => {
          const bx = cx + i * (bar + gap);
          const bh = Math.max(2, (colH * c.usage) / 100);
          const r = Math.min(4, bh, bar / 2);
          const top = y + colH - bh;
          return `<rect x="${f(bx)}" y="${f(y)}" width="${f(bar)}" height="${f(colH)}" rx="${f(Math.min(4, bar / 2))}" fill="${t.track}"/><path d="M${f(bx)} ${f(y + colH)}V${f(top + r)}Q${f(bx)} ${f(top)} ${f(bx + r)} ${f(top)}H${f(bx + bar - r)}Q${f(bx + bar)} ${f(top)} ${f(bx + bar)} ${f(top + r)}V${f(y + colH)}Z" fill="${t.accent}"/>`;
        })
        .join("");
      const usage = g.cluster && cpu.clusters[g.cluster];
      const name = g.cluster ? CLUSTER_WORD[g.cluster] : "Cores";
      const label = usage === undefined ? name : `${name} ${percent(usage)}`;
      const out = `${bars}${text(cx, y + h, label, { size: 12, fill: t.muted })}`;
      cx += g.list.length * (bar + gap) - gap + groupGap;
      return out;
    })
    .join("");
}

/** Short readings stacked at the top right: value first, then what it is. */
function factList(t: ChartTheme, right: number, y: number, facts: { label: string; value: string }[]): string {
  return facts
    .slice(0, 2)
    .map(
      (fact, i) =>
        glyphs(fact.value, right, y + 13 + i * 40, 15, t.fg, { weight: "medium", anchor: "end" }) +
        text(right, y + 29 + i * 40, fact.label, { size: 11, fill: t.muted, anchor: "end" }),
    )
    .join("");
}

export function cpuCard(t: ChartTheme, c: CpuCard): string {
  const H = c.cpu.cores.length ? 346 : 258;
  const right = CARD_W - PAD;
  const heroX = PAD + 74;
  const number = String(Math.round(c.cpu.usage));
  const numberW = glyphWidth(number, 52, "bold");
  return doc(
    t,
    CARD_W,
    H,
    `${glassPanel(t, 0.5, 0.5, CARD_W - 1, H - 1, 16)}
${vessel(t, PAD + 2, PAD + 4, 50, 78, { id: "v", level: c.cpu.usage / 100, color: levelColor(t, c.level) })}
${glyphs(number, heroX, PAD + 46, 52, t.fg)}${glyphs("%", heroX + numberW + 4, PAD + 46, 26, t.muted)}
${text(heroX, PAD + 76, `User ${percent(c.cpu.user)}, system ${percent(c.cpu.system)}`, { size: 13, fill: t.muted })}
${c.level === "normal" ? "" : statusPill(t, heroX + numberW + 38, PAD + 20, LEVEL_WORD[c.level], levelColor(t, c.level))}
${factList(t, right, PAD + 4, c.facts ?? [])}
${timeline(t, PAD, 124, CARD_W - PAD * 2, 110, [{ points: c.history, color: t.accent }], {
  id: "tl",
  now: c.now,
  windowMs: 60_000,
  lagMs: c.lagMs,
  max: 100,
  marks: [
    { value: 100, label: "100%" },
    { value: 50, label: "50%" },
  ],
  startLabel: "1 minute ago",
})}
${cores(t, PAD, 258, CARD_W - PAD * 2, 68, c.cpu)}`,
  );
}

/** The same facts in words, for VoiceOver. */
export function cpuAlt(c: CpuCard): string {
  const clusters = (Object.entries(c.cpu.clusters) as [Cluster, number][])
    .map(([k, v]) => `${CLUSTER_WORD[k]} cores ${percent(v)}`)
    .join(", ");
  const peak = c.history.length
    ? `, peak ${percent(Math.max(...c.history.map((p) => p.value)))} in the last minute`
    : "";
  return `CPU ${percent(c.cpu.usage)}, ${LEVEL_WORD[c.level].toLowerCase()}. User ${percent(c.cpu.user)}, system ${percent(c.cpu.system)}${peak}.${(c.facts ?? []).map((x) => ` ${x.label} ${x.value}.`).join("")}${clusters ? ` ${clusters}.` : ""}`;
}

export const cpuImage = (t: ChartTheme, c: CpuCard) => mdImage(cpuCard(t, c), cpuAlt(c), CARD_W);
