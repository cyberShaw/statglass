import { describe, expect, it } from "vitest";
import { DEFAULT_LIMITS, limitsFrom } from "../src/alerts/limits";
import { levels, type Problem } from "../src/alerts/problems";
import { CLEAR_MS, QUIET_MS, type Topic, type WatchState, watch } from "../src/alerts/watch";
import { RANGE, historyCard } from "../src/charts/history";
import { chartTheme } from "../src/charts/theme";
import { LOG_KEYS, type LogRow, formatRow, logRow, parseRows, summarize } from "../src/core/log";
import { type Snapshot, emptySample, missing, ok } from "../src/core/snapshot";
import { figure, titleOf } from "../src/menubar/title";

const ALL = new Set<Topic>(["cpu", "memory", "disk", "temperature", "battery", "machine"]);
const MIN = 60_000;
const disk = (level: Problem["level"] = "high"): Problem => ({
  subject: "disk",
  level,
  title: "Disk almost full",
  detail: "",
});
const cpu: Problem = { subject: "cpu", level: "high", title: "CPU is busy", detail: "" };
const FAILURE = { failure: { title: "No answer", advice: "It may be asleep." } };

/** Runs one check a minute and returns the alerts of each. */
function play(steps: (Problem[] | "away")[], topics = ALL, gap = MIN) {
  let state: WatchState | undefined;
  return steps.map((s, i) => {
    const found = s === "away" ? FAILURE : { problems: s };
    const r = watch(state, { now: 1e12 + i * gap, name: "build-mac", found, confirm: 2, topics });
    state = JSON.parse(JSON.stringify(r.state)) as WatchState;
    return r.alerts.map((a) => a.title);
  });
}

describe("alerts", () => {
  it("tells about a full disk once, and again only when it gets worse", () => {
    const out = play([[disk()], [disk()], [disk()], [disk("critical")], [disk("critical")], [disk()]]);
    expect(out).toEqual([["Disk almost full on build-mac"], [], [], ["Disk almost full on build-mac"], [], []]);
  });
  it("waits for load to last", () => {
    expect(play([[cpu], [], [cpu], [cpu]])).toEqual([[], [], [], ["CPU is busy on build-mac"]]);
  });
  it("does not repeat a value that hovers at its limit", () => {
    const hover = Array.from({ length: 40 }, (_, i) => (i % 2 ? [] : [disk()]));
    expect(play(hover).flat()).toHaveLength(1);
  });
  it("tells again when a problem comes back after it was gone, but not within the quiet hour", () => {
    const gone = Array.from({ length: CLEAR_MS / MIN + 2 }, () => [] as Problem[]);
    const back = Array.from({ length: QUIET_MS / MIN }, () => [disk()]);
    const out = play([[disk()], ...gone, ...back]);
    expect(out.flat()).toHaveLength(2);
    expect(out.findIndex((a, i) => i > 0 && a.length)).toBe(QUIET_MS / MIN);
  });
  it("reports a machine after three misses in a row, and its return", () => {
    const out = play(["away", "away", [], "away", "away", "away", "away", []]);
    expect(out).toEqual([[], [], [], [], [], ["Cannot read build-mac"], [], ["build-mac is back"]]);
  });
  it("starts counting again after this Mac slept", () => {
    expect(play(["away", "away", "away"], ALL, 30 * MIN).flat()).toEqual([]);
    expect(play([[cpu], [cpu]], ALL, 30 * MIN).flat()).toEqual([]);
  });
  it("says nothing about a topic that is off", () => {
    expect(play([[disk()], "away", "away", "away"], new Set<Topic>(["cpu"])).flat()).toEqual([]);
  });
});

const { at: _at, cpu: _cpu, diskIo: _io, net: _net, ...empty } = emptySample(0);
const snap = (o: Partial<Snapshot> = {}): Snapshot => ({
  ...empty,
  receivedAt: 1_765_000_000_000,
  cpu: ok({ usage: 42.26, user: 30, system: 12, cores: [], clusters: {} }),
  diskIo: missing("x"),
  net: ok({ rx: 2_100_000, tx: 900, interfaces: [] }),
  memory: ok({ total: 100, used: 80, available: 20, pressure: "normal" as const }),
  volumes: ok([{ mount: "/", name: "Main", total: 500e9, used: 425e9, available: 75e9 }]),
  ...o,
});

describe("limits", () => {
  it("keeps the old defaults", () => {
    expect(DEFAULT_LIMITS).toEqual({
      cpu: { high: 85, critical: 97 },
      memory: undefined,
      disk: { high: 90, critical: 95 },
      temperature: { high: 95, critical: 105 },
    });
    expect(limitsFrom({ memoryHigh: "auto", diskHigh: "nonsense" })).toEqual(DEFAULT_LIMITS);
  });
  it("follows the user", () => {
    expect(levels(snap(), {}).disk).toBe("normal");
    expect(levels(snap(), {}, limitsFrom({ diskHigh: "80" })).disk).toBe("high");
    const h = { memory: [0, 10, 20, 30].map((s) => ({ at: s * 1000, value: 80 })) };
    // The Mac says memory is fine, and the user's own limit outranks that.
    expect(levels(snap(), h).memory).toBe("normal");
    expect(levels(snap(), h, limitsFrom({ memoryHigh: "75" })).memory).toBe("high");
  });
});

describe("history log", () => {
  it("survives writing and reading", () => {
    const row = logRow(snap());
    expect(formatRow(row)).toBe("1765000000,42.3,80,,,85,2100000,900");
    expect(parseRows(formatRow(row))).toEqual([
      { at: row.at, cpu: 42.3, memory: 80, disk: 85, rx: 2_100_000, tx: 900 },
    ]);
    expect(parseRows(`${formatRow(row)}\n17650`)).toHaveLength(1);
    expect(parseRows(formatRow(row), row.at + 1)).toHaveLength(0);
    // Old files are read by position.
    expect(LOG_KEYS.slice(0, 9)).toEqual([
      "cpu",
      "memory",
      "gpu",
      "temperature",
      "disk",
      "rx",
      "tx",
      "watts",
      "battery",
    ]);
  });
  it("leaves holes where nobody was watching", () => {
    const rows: LogRow[] = [0, 1, 8, 9].map((m) => ({ at: m * MIN, cpu: m }));
    const s = summarize(rows, "cpu", 0, 10 * MIN, 5)!;
    expect(s.slots.map((x) => x?.mean)).toEqual([0.5, undefined, undefined, undefined, 8.5]);
    expect([s.max, s.maxAt]).toEqual([9, 9 * MIN]);
    expect(summarize(rows, "gpu", 0, 10 * MIN, 5)).toBeUndefined();
  });
  it("draws a card that fits the pane, and none without readings", () => {
    const now = snap().receivedAt;
    const o = { range: "day" as const, now, unit: "c" as const };
    const rows = Array.from({ length: 900 }, (_, i) => ({
      ...logRow(snap()),
      gpu: 5,
      temperature: 50,
      at: now - i * MIN,
    }));
    const card = historyCard(chartTheme("dark"), { ...o, rows: rows.reverse() })!;
    expect(card.svg(0)).not.toMatch(/NaN|undefined|Infinity/);
    expect(Number(/height="(\d+)"/.exec(card.svg(0))![1])).toBeLessThanOrEqual(292);
    expect(card.alt).toContain("CPU 42% on average");
    expect(historyCard(chartTheme("dark"), { ...o, rows: [] })).toBeUndefined();
    expect(RANGE.hour.slots).toBeLessThanOrEqual(60);
  });
});

describe("menu bar title", () => {
  const show = (kind: Parameters<typeof figure>[0]) => ({ kind, shown: figure(kind, snap(), {}, DEFAULT_LIMITS)! });
  it("names percentages only when there are several", () => {
    expect(titleOf([show("cpu")])).toBe("42%");
    expect(titleOf([show("cpu"), show("memory")])).toBe("CPU 42%  MEM 80%");
    expect(titleOf([show("cpu"), show("network")])).toBe("42%  ↓2.1M ↑0K");
    expect(titleOf([show("diskFree")])).toBe("75 GB");
  });
  it("leaves out what is not reported", () => {
    expect(figure("gpu", snap(), {}, DEFAULT_LIMITS)).toBeUndefined();
    expect(figure("battery", snap(), {}, DEFAULT_LIMITS)).toBeUndefined();
  });
});
