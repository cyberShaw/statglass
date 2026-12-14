import { describe, expect, it } from "vitest";
import { HOLD_MS, Hold } from "../src/core/hold";
import { machineChoices, parseViewId, viewId, viewTitle } from "../src/ui/machine-dropdown";

const buildMac = { id: "ssh:build-mac", name: "build-mac", host: "build-mac" };

describe("machine dropdown", () => {
  it("always holds the chosen machine, also before the saved ones are read", () => {
    expect(machineChoices(undefined, "ssh:build-mac", "build-mac").map((c) => c.id)).toEqual(["local", "ssh:build-mac"]);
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
});
