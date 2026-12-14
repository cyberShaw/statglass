import { describe, expect, it } from "vitest";
import type { Problem } from "../src/alerts/problems";
import { confirmed, newWatch } from "../src/alerts/watch";
import type { LogRow } from "../src/core/log";
import { emptySample, ok } from "../src/core/snapshot";
import { derive } from "../src/core/derive";
import { hourOf, keepRow, machineLine } from "../src/core/widget-data";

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
