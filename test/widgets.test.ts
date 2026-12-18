import { describe, expect, it } from "vitest";
import type { Problem } from "../src/alerts/problems";
import { confirmed, newWatch } from "../src/alerts/watch";
import type { LogRow } from "../src/core/log";
import { emptySample, ok } from "../src/core/snapshot";
import { derive } from "../src/core/derive";
import {
  WIDGET_KEYS,
  WIDGET_ROWS,
  ago,
  byConcern,
  hourOf,
  keepRow,
  machineLine,
  remoteGap,
  shortName,
} from "../src/core/widget-data";

const MIN = 60_000;
const now = 100 * 60 * MIN;
const row = (minutesAgo: number, cpu: number): LogRow => ({ at: now - minutesAgo * MIN, cpu });

describe("widget charts", () => {
  it("ends the hour with the live reading and leaves out what is older", () => {
    expect(hourOf([row(90, 1), row(2, 20), row(1, 30)], "cpu", now, 40)).toEqual([
      { time: now - 2 * MIN, value: 20 },
      { time: now - MIN, value: 30 },
      { time: now, value: 40 },
    ]);
  });
  it("breaks the line where nothing was recorded", () => {
    expect(hourOf([row(30, 1), row(1, 2)], "cpu", now).map((p) => p.value)).toEqual([1, null, 2]);
  });
  it("leaves out a value that was not read", () => {
    expect(hourOf([row(1, 2)], "gpu", now)).toEqual([]);
  });
  it("keeps one row a minute for an hour", () => {
    let own: LogRow[] = [];
    for (let s = 0; s <= 2 * 60; s++) own = keepRow(own, { at: now + s * 30_000, cpu: s });
    expect(own.length).toBeGreaterThan(55);
    expect(own.length).toBeLessThanOrEqual(61);
    // A clock that was set back must not stop it.
    expect(keepRow([row(-10, 1)], row(0, 2))).toEqual([row(0, 2)]);
  });
});

describe("a machine in a few words", () => {
  const snapshot = {
    ...derive(undefined, emptySample(0), now),
    memory: ok({ total: 100, used: 40, available: 60 }),
  };
  const full: Problem = { subject: "disk", level: "critical", title: "Disk almost full", detail: "1 GB free" };
  it("names the problem, or the figures", () => {
    expect(machineLine({ at: now, snapshot, problems: [], now }).text).toBe("Memory 40%");
    expect(machineLine({ at: now, snapshot, problems: [full], now })).toEqual({
      text: "Disk almost full",
      note: "1 GB free",
      level: "critical",
    });
    expect(machineLine({ at: now, snapshot, failure: { title: "No answer" }, problems: [full], now }).text).toBe(
      "No answer",
    );
  });
  it("never shows old figures as current", () => {
    expect(machineLine({ at: now - 20 * MIN, snapshot, problems: [full], now })).toEqual({
      text: "No recent check",
      level: "normal",
    });
    expect(machineLine({ problems: [], now }).text).toBe("Not checked yet");
  });
  it("waits until a busy CPU has lasted", () => {
    const busy: Problem = { subject: "cpu", level: "high", title: "CPU is busy", detail: "" };
    const state = (count: number) => ({ ...newWatch(), seen: { cpu: { count, at: now } } });
    expect(confirmed([busy, full], undefined, 2)).toEqual([full]);
    expect(confirmed([busy], state(1), 2)).toEqual([]);
    expect(confirmed([busy], state(2), 2)).toEqual([busy]);
  });
});

describe("the Machines widget's order", () => {
  it("puts machines in trouble first and keeps the rest in order, up to a full widget", () => {
    const row = (id: string, level: "normal" | "high" | "critical") => ({ id, level });
    const rows = [row("local", "normal"), row("a", "high"), row("b", "normal"), row("c", "critical")];
    expect(byConcern(rows).map((r) => r.id)).toEqual(["c", "a", "local", "b"]);
    const many = Array.from({ length: 20 }, (_, i) => row(String(i), i === 19 ? "critical" : "normal"));
    expect(byConcern(many)).toHaveLength(WIDGET_ROWS);
    expect(byConcern(many)[0].id).toBe("19");
  });
});

describe("Live Stats for another machine", () => {
  const at = now - 2 * MIN;
  const gap = (o: Partial<Parameters<typeof remoteGap>[0]>) =>
    remoteGap({ name: "build-mac", off: false, at, now, ...o });
  it("offers to start the check while it is off or has never run", () => {
    expect(gap({ off: true })).toMatchObject({ title: "Background check is off", start: true });
    expect(gap({ at: undefined })).toMatchObject({ title: "build-mac not checked yet", start: true });
  });
  it("never draws an old reading as current", () => {
    expect(gap({ at: now - 20 * MIN })).toEqual({ title: "build-mac check is old", subtitle: "Last checked 20m ago" });
  });
  it("names a failed check, and draws a good one", () => {
    expect(gap({ failure: { title: "Cannot connect" } })?.title).toBe("build-mac: Cannot connect");
    expect(gap({})).toBeUndefined();
  });
  it("says how long ago in minutes, then hours", () => {
    expect([ago(5_000), ago(MIN), ago(119 * MIN), ago(3 * 60 * MIN)]).toEqual([
      "<1m ago",
      "1m ago",
      "119m ago",
      "3h ago",
    ]);
  });
  it("shortens long names", () => {
    expect(shortName("office-build-mac")).toBe("office-buil…");
    expect(shortName("build-mac")).toBe("build-mac");
  });
  it("has four charts in every setting, CPU first", () => {
    for (const keys of Object.values(WIDGET_KEYS)) expect([keys.length, keys[0]]).toEqual([4, "cpu"]);
  });
});
