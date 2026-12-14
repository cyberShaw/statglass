// Menu-bar meter icon: two small glass vessels (session, weekly), the Limitglass meter at menu-bar size. Pure.
// Drawn as a base64 data: SVG (the only image form that rendered in both hosts in Phase 0).
import { svgDataUri } from "../core/encoding";
import { clampPct } from "../core/format";

export type MeterColors = { fill: string; track: string; warn: string; crit: string };

export const METER_LIGHT: MeterColors = {
  fill: "#1d1d1f",
  track: "rgba(0,0,0,0.22)",
  warn: "#C77700",
  crit: "#D70015",
};
export const METER_DARK: MeterColors = {
  fill: "#f5f5f7",
  track: "rgba(255,255,255,0.30)",
  warn: "#FFB340",
  crit: "#FF6961",
};

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * 32×32 viewBox, shown at menu-bar size: two small glass vessels, session on the left and weekly on the right,
 * filling as you use them (used percent, whatever the title's display mode). A missing window is an empty glass.
 */
export function meterSvg(
  session: number | undefined,
  weekly: number | undefined,
  colors: MeterColors,
  thresholds: { warning: number; critical: number },
): string {
  const top = 4,
    bottom = 28,
    r = 3.5;
  const glass = (x: number, w: number, used: number | undefined, id: string) => {
    const body = `M${x} ${top}V${bottom - r}Q${x} ${bottom} ${x + r} ${bottom}H${x + w - r}Q${x + w} ${bottom} ${x + w} ${bottom - r}V${top}`;
    const outline = `<path d="${body}" fill="none" stroke="${colors.fill}" stroke-opacity="0.75" stroke-width="1.6" stroke-linejoin="round"/>`;
    if (used === undefined) return outline;
    const p = clampPct(used);
    const color = p >= thresholds.critical ? colors.crit : p >= thresholds.warning ? colors.warn : colors.fill;
    const inner = bottom - top - 2;
    const ly = p <= 0 ? bottom : bottom - 1 - Math.max(1.5, (inner * p) / 100);
    return `<clipPath id="${id}"><path d="${body}Z"/></clipPath><rect x="${x}" y="${r2(ly)}" width="${w}" height="${r2(bottom - ly)}" fill="${color}" clip-path="url(#${id})"/>${outline}`;
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">${glass(5, 9, session, "s")}${glass(18, 9, weekly, "w")}</svg>`;
}

/** The Rings meter style's icon: two stacked bars (session over weekly), like CodexBar's Meter style. */
export function barsSvg(
  session: number | undefined,
  weekly: number | undefined,
  colors: MeterColors,
  thresholds: { warning: number; critical: number },
): string {
  const bar = (y: number, h: number, used: number | undefined) => {
    const x = 3;
    const w = 26;
    const track = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${colors.track}"/>`;
    if (used === undefined) return track;
    const p = clampPct(used);
    const color = p >= thresholds.critical ? colors.crit : p >= thresholds.warning ? colors.warn : colors.fill;
    const fw = p <= 0 ? 0 : Math.max(h, (w * p) / 100);
    return `${track}<rect x="${x}" y="${y}" width="${r2(fw)}" height="${h}" rx="${h / 2}" fill="${color}"/>`;
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">${bar(7, 8, session)}${bar(19, 6, weekly)}</svg>`;
}

/** C28: a pie for the window closest to its limit, filling clockwise from the top. */
export function pieSvg(
  used: number | undefined,
  colors: MeterColors,
  thresholds: { warning: number; critical: number },
) {
  const cx = 16,
    cy = 16,
    r = 12;
  const ring = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${colors.fill}" stroke-opacity="0.75" stroke-width="1.6"/>`;
  if (used === undefined)
    return `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">${ring}</svg>`;
  const p = clampPct(used);
  const color = p >= thresholds.critical ? colors.crit : p >= thresholds.warning ? colors.warn : colors.fill;
  const inner = r - 2.5;
  let wedge = "";
  if (p >= 99.95) wedge = `<circle cx="${cx}" cy="${cy}" r="${inner}" fill="${color}"/>`;
  else if (p > 0) {
    const a = (Math.max(p, 3) / 100) * 2 * Math.PI;
    const x = r2(cx + inner * Math.sin(a));
    const y = r2(cy - inner * Math.cos(a));
    wedge = `<path d="M${cx} ${cy}V${r2(cy - inner)}A${inner} ${inner} 0 ${a > Math.PI ? 1 : 0} 1 ${x} ${y}Z" fill="${color}"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">${wedge}${ring}</svg>`;
}

export function pieIcon(used: number | undefined, thresholds: { warning: number; critical: number }) {
  return {
    light: svgDataUri(pieSvg(used, METER_LIGHT, thresholds)),
    dark: svgDataUri(pieSvg(used, METER_DARK, thresholds)),
  };
}

export function meterIcon(
  session: number | undefined,
  weekly: number | undefined,
  thresholds: { warning: number; critical: number },
  style: "glass" | "rings" = "glass",
): { light: string; dark: string } {
  const draw = style === "rings" ? barsSvg : meterSvg;
  return {
    light: svgDataUri(draw(session, weekly, METER_LIGHT, thresholds)),
    dark: svgDataUri(draw(session, weekly, METER_DARK, thresholds)),
  };
}

/** Bucket for Raycast's built-in CircleProgress icons. */
export function progressBucket(usedPercent: number | undefined): 0 | 25 | 50 | 75 | 100 {
  if (usedPercent === undefined) return 0;
  const p = clampPct(usedPercent);
  if (p >= 95) return 100;
  if (p >= 62.5) return 75;
  if (p >= 37.5) return 50;
  if (p >= 12.5) return 25;
  return 0;
}
