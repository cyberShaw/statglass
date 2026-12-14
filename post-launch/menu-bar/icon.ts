// The menu bar icon: one small glass vessel, as full as the value beside it. Adapted from Limitglass. Pure.
import { f } from "../../src/charts/svg";
import type { Level } from "../../src/charts/theme";
import { svgDataUri } from "../../src/core/encoding";

type Colors = { ink: string; high: string; critical: string };
const LIGHT: Colors = { ink: "#1d1d1f", high: "#C77700", critical: "#D70015" };
const DARK: Colors = { ink: "#f5f5f7", high: "#FFB340", critical: "#FF6961" };

/** 32 × 32, shown at half that. `fill` is 0 to 1; left out, the glass is empty. */
export function vesselSvg(fill: number | undefined, level: Level, c: Colors): string {
  const [x, w, top, bottom, r] = [7, 18, 4, 28, 5];
  const body = `M${x} ${top}V${bottom - r}Q${x} ${bottom} ${x + r} ${bottom}H${x + w - r}Q${x + w} ${bottom} ${x + w} ${bottom - r}V${top}`;
  const color = level === "normal" ? c.ink : c[level];
  const height = fill === undefined ? 0 : Math.max(2, (bottom - top - 2) * Math.max(0, Math.min(1, fill)));
  const liquid = height
    ? `<clipPath id="v"><path d="${body}Z"/></clipPath><rect x="${x}" y="${f(bottom - height)}" width="${w}" height="${f(height)}" fill="${color}" clip-path="url(#v)"/>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">${liquid}<path d="${body}" fill="none" stroke="${color}" stroke-opacity="0.85" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

export const vesselIcon = (fill: number | undefined, level: Level) => ({
  light: svgDataUri(vesselSvg(fill, level, LIGHT)),
  dark: svgDataUri(vesselSvg(fill, level, DARK)),
});
