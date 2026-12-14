// The few places where Raycast and Tinycast need different things. Everything else is shared.
import { Color } from "@raycast/api";
import type { Level } from "../charts/theme";

export const IS_TINYCAST = "tinycast" in process.versions;

/** List text is typed to take only named colors, but Tinycast reads these too. */
const pair = (light: string, dark: string) => ({ light, dark }) as unknown as Color;

/**
 * Status text in a list. Raycast adapts its own colors to the background. Tinycast's orange and red are too pale on its
 * light gray, so it gets darker ones: at least 4.5:1 there, also on a selected row.
 */
export const LEVEL_COLOR: Record<Level, Color> = {
  normal: Color.SecondaryText,
  high: IS_TINYCAST ? pair("#7A3300", "#FFB340") : Color.Orange,
  critical: IS_TINYCAST ? pair("#930D0D", "#FF7A73") : Color.Red,
};
