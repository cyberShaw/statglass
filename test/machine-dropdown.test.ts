import { describe, expect, it } from "vitest";
import { GlideClock } from "../src/core/glide-clock";
import { HOLD_MS, Hold } from "../src/core/hold";
import { machineChoices, parseViewId, viewId, viewTitle } from "../src/ui/machine-dropdown";

const buildMac = { id: "ssh:build-mac", name: "build-mac", host: "build-mac" };

describe("machine dropdown", () => {
  it("always holds the chosen machine, also before the saved ones are read", () => {
    expect(machineChoices(undefined, "ssh:build-mac", "build-mac").map((c) => c.id)).toEqual([
      "local",
      "ssh:build-mac",
    ]);
    expect(machineChoices([buildMac], "ssh:build-mac").map((c) => c.name)).toEqual(["This Mac", "build-mac"]);
    expect(machineChoices(undefined, "local")).toHaveLength(1);
  });
  it("names the machine only when there are several", () => {
    const [local] = machineChoices([], "local");
    expect(viewTitle([local], local, "cpu")).toBe("Sort by CPU");
    const both = machineChoices([buildMac], "local");
    expect(viewTitle(both, both[1], "memory")).toBe("build-mac by Memory");
  });
  it("packs machine and sorting into one value", () => {
    expect(parseViewId(viewId("odd|id", "disk"))).toEqual({ machine: "odd|id", sort: "disk" });
    expect(parseViewId("ssh:build-mac")).toBeUndefined();
    expect(parseViewId("ssh:build-mac|size")).toBeUndefined();
  });
});

describe("hold", () => {
  it("keeps the list still for a while after each move", () => {
    const h = new Hold();
    expect(h.selected(0, 1000)).toBe(false);
    expect(h.selected(1, 5000)).toBe(true);
    expect(h.selected(2, 6000)).toBe(true);
    expect(h.active(6000 + HOLD_MS - 1)).toBe(true);
    expect(h.active(6000 + HOLD_MS)).toBe(false);
  });
  it("is not started by rows moving under the selection", () => {
    const h = new Hold();
    h.selected(3, 0);
    h.landed(5000);
    expect(h.selected(3, 5050)).toBe(false);
    // A move right after an update still counts.
    expect(h.selected(4, 5100)).toBe(true);
    h.release();
    expect(h.active(5101)).toBe(false);
  });
  it("lasts as long as a scroll and a while after it", () => {
    const h = new Hold();
    h.scrolled(true, 0);
    expect(h.active(60_000)).toBe(true);
    h.scrolled(false, 60_000);
    expect(h.active(60_000 + HOLD_MS - 1)).toBe(true);
    expect(h.active(60_000 + HOLD_MS)).toBe(false);
  });
});

describe("chart clock", () => {
  it("stands still while held, then catches up without a jump or a step back", () => {
    const c = new GlideClock();
    expect(c.now(1000, false)).toBe(1000);
    for (let t = 1033; t <= 3000; t += 33) expect(c.now(t, true)).toBe(1000);
    let last = 1000;
    let biggest = 0;
    for (let t = 3033; t <= 6000; t += 33) {
      const now = c.now(t, false);
      expect(now).toBeGreaterThan(last);
      biggest = Math.max(biggest, now - last);
      last = now;
    }
    expect(last).toBe(5970);
    // 500 ms are about 3 px of a chart.
    expect(biggest).toBeLessThan(500);
  });
});
