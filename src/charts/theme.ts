// Chart palette: light/dark glass, per-provider accents, status colors. Pure.
import type { ProviderId } from "../core/model";

/** Provider accents, light and dark. */
export const ACCENT: Record<string, { light: string; dark: string; light2: string; dark2: string }> = {
  // The second accent is a warm grey, not amber, so it can't be mistaken for the warning color.
  claude: { light: "#C15F3C", dark: "#E58A66", light2: "#9A8E80", dark2: "#CFC3B4" },
  codex: { light: "#2F6FEB", dark: "#7AA5FF", light2: "#7C4DFF", dark2: "#B49BFF" },
};

/** Accent for a plugin provider from its single brand tint (lighter in dark mode, readable on glass). */
export function registerAccent(id: string, hex: string) {
  if (ACCENT[id]) return;
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  const rgb = m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : [107, 114, 128];
  const mix = (t: number, to: number) =>
    `#${rgb
      .map((c) =>
        Math.round(c + (to - c) * t)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")}`;
  // Near-black brand colors would vanish in dark mode: lift them hard.
  const lum = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
  ACCENT[id] = {
    light: lum > 0.75 ? mix(0.4, 0) : `#${m ? m[1] : "6B7280"}`,
    dark: mix(lum < 0.25 ? 0.65 : 0.3, 255),
    light2: mix(0.45, 255),
    dark2: mix(lum < 0.25 ? 0.8 : 0.55, 255),
  };
}

export type Appearance = "light" | "dark";

export type ChartTheme = {
  appearance: Appearance;
  fg: string;
  muted: string;
  faint: string;
  track: string;
  hairline: string;
  glassTop: string;
  glassBottom: string;
  specular: string;
  ok: string;
  warn: string;
  crit: string;
  accent: string;
  accent2: string;
};

export function chartTheme(appearance: Appearance, provider?: ProviderId): ChartTheme {
  const dark = appearance === "dark";
  const a = (provider && ACCENT[provider]) || {
    light: "#5B5BD6",
    dark: "#9B9BFF",
    light2: "#C15F3C",
    dark2: "#E58A66",
  };
  return {
    appearance,
    fg: dark ? "#F2F4F8" : "#14171F",
    muted: dark ? "#A3ABBD" : "#5A6273",
    // Decoration only (guide lines, dashes): text uses `muted`, which stays readable on glass.
    faint: dark ? "rgba(255,255,255,0.38)" : "rgba(20,23,31,0.38)",
    track: dark ? "rgba(255,255,255,0.10)" : "rgba(20,23,31,0.08)",
    hairline: dark ? "rgba(255,255,255,0.16)" : "rgba(20,23,31,0.10)",
    glassTop: dark ? "rgba(255,255,255,0.09)" : "rgba(255,255,255,0.75)",
    glassBottom: dark ? "rgba(255,255,255,0.02)" : "rgba(255,255,255,0.30)",
    specular: dark ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.9)",
    ok: dark ? "#4ADE80" : "#16A34A",
    // Yellow-amber, not orange: the light orange sat next to Claude's terracotta accent and read as the same color.
    warn: dark ? "#FBBF24" : "#A16207",
    crit: dark ? "#F87171" : "#DC2626",
    accent: dark ? a.dark : a.light,
    accent2: dark ? a.dark2 : a.light2,
  };
}

/** "Near limit" / "Critical": the word that goes with the warning and critical colors, so color is never alone. */
export function levelWord(usedPercent: number, warning: number, critical: number): string | undefined {
  if (usedPercent >= critical) return "Critical";
  if (usedPercent >= warning) return "Near limit";
  return undefined;
}

/** Bar/ring color by used percent against the user's thresholds. */
export function levelColor(t: ChartTheme, usedPercent: number, warning: number, critical: number): string {
  if (usedPercent >= critical) return t.crit;
  if (usedPercent >= warning) return t.warn;
  return "url(#accentGrad)";
}
