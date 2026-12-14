// What a pane or screen shows when there is nothing to measure: empty glassware, never a made-up value. Pure.
import { svgDataUri } from "../core/encoding";
import { CARD_W, type Card, INNER_W, PAD, card } from "./card";
import { clip, clipGlyphs, glyphs, text } from "./svg";
import { type Appearance, type ChartTheme, chartTheme } from "./theme";
import { vessel } from "./vessel";

const glass = (t: ChartTheme, x: number, y: number, w: number, h: number, id: string) =>
  vessel(t, x, y, w, h, { id, level: 0, color: t.accent });

/** A reading that does not exist on this machine, and why. */
export function missingCard(t: ChartTheme, reason: string): Card {
  return card(
    t,
    104,
    `${glass(t, PAD + 2, 20, 42, 62, "v")}${glyphs(clipGlyphs(reason, INNER_W - 66, 17, "medium"), PAD + 64, 58, 17, t.fg, { weight: "medium" })}`,
    `${reason}.`,
  );
}

const READINGS: [name: string, unit: string][] = [
  ["Temperatures", "°C"],
  ["Fans", "RPM"],
  ["Power", "W"],
  ["Each core", "%"],
];

/** Offers the helper: what it adds, what it does to the other Mac, and the key that installs it. */
export function helperCard(t: ChartTheme, o: { machine: string; update: boolean }): Card {
  const title = o.update ? `Update the helper on ${o.machine}` : `Add the helper to ${o.machine}`;
  const why = o.update
    ? "The copy there is too old for this Statglass."
    : "It reads what a Mac's built-in commands leave out.";
  const terms = [
    "One small file in your Library folder there",
    "Runs only while you are watching, without admin rights",
    "Can be removed from here at any time",
  ];
  const action = o.update ? "Update Helper…" : "Install Helper…";
  const benchY = 148;
  const col = INNER_W / READINGS.length;
  const bench = READINGS.map(([name, unit], i) => {
    const cx = PAD + col * (i + 0.5);
    return `${glass(t, cx - 22, benchY - 62, 44, 60, `v${i}`)}${glyphs(unit, cx - 3, benchY - 14, 12, t.muted, { weight: "medium", anchor: "middle" })}${text(cx, benchY + 22, name, { size: 12, fill: t.fg, anchor: "middle" })}`;
  }).join("");
  const tick = (y: number) =>
    `<path d="M${PAD + 1} ${y - 4}l3.5 3.5l7 -7.5" fill="none" stroke="${t.accent}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
  const list = terms
    .map((s, i) => `${tick(198 + i * 21)}${text(PAD + 22, 198 + i * 21, s, { size: 12, fill: t.muted })}`)
    .join("");
  const footY = 256;
  const key = `<rect x="${PAD}" y="${footY + 12}" width="26" height="22" rx="6" fill="${t.track}" stroke="${t.hairline}"/><path d="M${PAD + 18} ${footY + 18}v5h-9m3 -3l-3 3l3 3" fill="none" stroke="${t.fg}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>${glyphs(action, PAD + 36, footY + 28, 14, t.fg, { weight: "medium" })}`;
  return card(
    t,
    footY + 46,
    `${glyphs(clipGlyphs(title, INNER_W, 21, "medium"), PAD, 40, 21, t.fg, { weight: "medium" })}${text(PAD, 62, clip(why, INNER_W, 13), { size: 13, fill: t.muted })}
<line x1="${PAD}" y1="${benchY}" x2="${CARD_W - PAD}" y2="${benchY}" stroke="${t.faint}"/>${bench}${list}
<line x1="${PAD}" y1="${footY}" x2="${CARD_W - PAD}" y2="${footY}" stroke="${t.hairline}"/>${key}`,
    `${title}. ${why} It adds ${READINGS.map(([name]) => name.toLowerCase()).join(", ")}. ${terms.join(". ")}. Press Return to ${o.update ? "update" : "install"} it.`,
  );
}

export type ArtKind = "waiting" | "problem" | "approval";

/** One empty glass for a whole empty screen, with a mark for what is in the way. */
export function emptyArt(appearance: Appearance, kind: ArtKind): string {
  const t = chartTheme(appearance);
  const color = kind === "problem" ? t.warnFill : t.accent;
  const ink = appearance === "dark" || kind === "problem" ? "#14171F" : "#FFFFFF";
  const mark =
    kind === "waiting"
      ? ""
      : `<circle cx="80" cy="94" r="15" fill="${color}"/>${
          kind === "problem"
            ? `<path d="M80 87v8" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/><circle cx="80" cy="100.5" r="1.7" fill="${ink}"/>`
            : `<rect x="73.5" y="92.5" width="13" height="9.5" rx="2" fill="${ink}"/><path d="M76 92.5v-2.5a4 4 0 0 1 8 0v2.5" fill="none" stroke="${ink}" stroke-width="2"/>`
        }`;
  const [w, h] = [112, 124];
  return svgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.glassTop}"/><stop offset="1" stop-color="${t.glassBottom}"/></linearGradient><filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="8"/></filter></defs>${glass(t, 22, 10, 66, 94, "v")}${mark}</svg>`,
  );
}

export const emptyIcon = (kind: ArtKind) => ({
  source: { light: emptyArt("light", kind), dark: emptyArt("dark", kind) },
});
