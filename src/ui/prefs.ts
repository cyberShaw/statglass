// The extension's settings, read once per command.
import { Cache, getPreferenceValues } from "@raycast/api";
import { type LimitChoice, type Limits, limitsFrom } from "../alerts/limits";
import { DEFAULT_ROWS, PANES, type Pane } from "../core/panes";
import { type SortKey, isSortKey } from "../core/process-list";

export type Motion = "smooth" | "balanced" | "off";
type Raw = LimitChoice & {
  motion?: Motion;
  temperatureUnit?: string;
  listRows?: string;
  firstSort?: string;
} & { [K in `pane-${string}`]?: boolean };

export type Prefs = {
  motion: Motion;
  unit: "c" | "f";
  rows: number;
  limits: Limits;
  /** The panes to list. Overview always is. */
  panes: Set<Pane>;
  history: boolean;
  firstSort: SortKey;
};

export function readPrefs(): Prefs {
  const raw = getPreferenceValues<Raw>();
  return {
    motion: raw.motion ?? "balanced",
    unit: raw.temperatureUnit === "f" ? "f" : "c",
    rows: Number(raw.listRows) || DEFAULT_ROWS,
    limits: limitsFrom(raw),
    panes: new Set(PANES.filter((p) => p === "overview" || raw[`pane-${p}`] !== false)),
    history: raw["pane-history"] !== false,
    firstSort: isSortKey(raw.firstSort) ? raw.firstSort : "cpu",
  };
}

/** The machine the Dashboard and Processes open with. In the cache, because a screen needs it for its first drawing. */
export type First = { id: string; name: string };
const cache = new Cache();
export function firstMachine(): First | undefined {
  try {
    const first = JSON.parse(cache.get("first") ?? "null") as First | null;
    return first?.id ? first : undefined;
  } catch {
    return undefined;
  }
}
export const setFirstMachine = (first: First | undefined) =>
  first ? cache.set("first", JSON.stringify(first)) : void cache.remove("first");
