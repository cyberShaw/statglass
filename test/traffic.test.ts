import { describe, expect, it } from "vitest";
import { addTraffic, dayOf, trafficTotals } from "../src/core/traffic";
import { sinceText } from "../src/core/panes";

const at = new Date(2026, 11, 16, 12, 0).getTime();
const MIN = 60_000;

describe("traffic totals", () => {
  it("counts from the second check, per interface", () => {
    let t = addTraffic(undefined, [{ iface: "en0", rx: 1000, tx: 100 }], at);
    expect(t.days[dayOf(at)]).toEqual({ rx: 0, tx: 0 });
    t = addTraffic(t, [{ iface: "en0", rx: 1500, tx: 160 }], at + MIN);
    expect(t.days[dayOf(at)]).toEqual({ rx: 500, tx: 60 });
  });
  it("never counts an interface's bytes from before it was first seen, or across a restart", () => {
    let t = addTraffic(undefined, [{ iface: "en0", rx: 1000, tx: 100 }], at);
    // A new adapter brings its whole history, and en0 restarted from zero.
    t = addTraffic(
      t,
      [
        { iface: "en0", rx: 10, tx: 5 },
        { iface: "en7", rx: 9e9, tx: 9e9 },
      ],
      at + MIN,
    );
    expect(t.days[dayOf(at)]).toEqual({ rx: 0, tx: 0 });
    t = addTraffic(
      t,
      [
        { iface: "en0", rx: 20, tx: 5 },
        { iface: "en7", rx: 9e9 + 1, tx: 9e9 },
      ],
      at + 2 * MIN,
    );
    expect(t.days[dayOf(at)]).toEqual({ rx: 11, tx: 0 });
  });
  it("sums today, this month and last month", () => {
    const t = {
      days: {
        "2026-11-30": { rx: 1, tx: 1 },
        "2026-12-01": { rx: 10, tx: 2 },
        "2026-12-16": { rx: 100, tx: 20 },
      },
    };
    expect(trafficTotals(t, at)).toEqual({
      today: { rx: 100, tx: 20 },
      month: { rx: 110, tx: 22 },
      lastMonth: { rx: 1, tx: 1 },
      since: "2026-11-30",
    });
    expect(trafficTotals({ days: {} }, at)).toBeUndefined();
  });
  it("forgets days older than about a year", () => {
    const t = addTraffic({ days: { "2025-01-01": { rx: 1, tx: 1 } } }, [], at);
    expect(Object.keys(t.days)).toEqual([dayOf(at)]);
  });
  it("writes the first day counted plainly", () => {
    expect(sinceText("2026-12-01", at)).toBe("Dec 1");
    expect(sinceText("2025-12-01", at)).toBe("Dec 1, 2025");
  });
});
