import { describe, expect, it } from "vitest";
import { DEFAULT_LIMITS } from "../../../src/alerts/limits";
import { type Snapshot, emptySample, missing, ok } from "../../../src/core/snapshot";
import { figure, titleOf } from "../title";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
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
