// What the Root Search widgets show. Pure.
import type { Problem } from "../alerts/problems";
import type { Level } from "../charts/theme";
import { percent } from "./format";
import type { LogRow } from "./log";
import type { Snapshot } from "./snapshot";
import { valueOf } from "./snapshot";

export const HOUR_MS = 3600_000;
/** A hole longer than this breaks the line: the Mac slept, or nothing was recording. */
const HOLE_MS = 5 * 60_000;

export type WidgetKey = "cpu" | "memory" | "gpu" | "rx";
export type WidgetPoint = { time: number; value: number | null };

/** The last hour of one value, ending with the current reading. */
export function hourOf(rows: LogRow[], key: WidgetKey, now: number, live?: number): WidgetPoint[] {
  const seen = rows
    .filter((r) => r.at > now - HOUR_MS && r.at < now)
    .flatMap((r) => (r[key] === undefined ? [] : [{ time: r.at, value: r[key] as number }]))
    .sort((a, b) => a.time - b.time);
  if (live !== undefined) seen.push({ time: now, value: live });
  return seen.flatMap((p, i): WidgetPoint[] =>
    i && p.time - seen[i - 1].time > HOLE_MS ? [{ time: seen[i - 1].time + 1, value: null }, p] : [p],
  );
}

/** The widget's own readings, for when the background check is off. One a minute, for an hour. */
export function keepRow(own: LogRow[], row: LogRow): LogRow[] {
  const last = own[own.length - 1];
  if (last && row.at >= last.at && row.at - last.at < 45_000) return own;
  return [...own.filter((r) => r.at > row.at - HOUR_MS && r.at < row.at), row];
}

export type MachineLine = { text: string; note?: string; level: Level };
/** The check runs every minute, and asks a machine that is away every five. */
const OLD_MS = 12 * 60_000;

/** One machine in a few words: what is wrong, or else how busy it is. */
export function machineLine(o: {
  at?: number;
  snapshot?: Snapshot;
  failure?: { title: string };
  problems: Problem[];
  now: number;
}): MachineLine {
  if (o.at === undefined) return { text: "Not checked yet", level: "normal" };
  if (o.now - o.at > OLD_MS) return { text: "No recent check", level: "normal" };
  if (o.failure) return { text: o.failure.title, level: "high" };
  const cpu = valueOf(o.snapshot?.cpu);
  const memory = valueOf(o.snapshot?.memory);
  const figures = [
    cpu && `CPU ${percent(cpu.usage)}`,
    memory && `Memory ${percent((memory.used / memory.total) * 100)}`,
  ]
    .filter(Boolean)
    .join(", ");
  const [worst] = o.problems;
  return worst
    ? { text: worst.title, note: worst.detail, level: worst.level }
    : { text: figures || "Nothing reported", level: "normal" };
}
