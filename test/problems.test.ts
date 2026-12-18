import { describe, expect, it } from "vitest";
import { levels, mainVolume, problems } from "../src/alerts/problems";
import { type History, record, sustained } from "../src/core/history";
import { type Snapshot, emptySample, missing, ok } from "../src/core/snapshot";

const { at: _at, cpu: _cpu, diskIo: _io, net: _net, ...empty } = emptySample(0);
const snap = (o: Partial<Snapshot> = {}): Snapshot => ({
  ...empty,
  receivedAt: 0,
  cpu: missing("x"),
  diskIo: missing("x"),
  net: missing("x"),
  ...o,
});
const flat = (value: number, seconds: number) =>
  Array.from({ length: seconds + 1 }, (_, i) => ({ at: i * 1000, value }));
const volume = (used: number, total: number, o = {}) => ({
  mount: "/",
  name: "Main",
  total,
  used,
  available: total - used,
  ...o,
});

describe("problems", () => {
  it("ignores short bursts", () => {
    expect(levels(snap(), { cpu: flat(100, 10) }).cpu).toBe("normal");
    expect(levels(snap(), { cpu: flat(100, 40) }).cpu).toBe("critical");
    expect(sustained(flat(50, 10), 30_000)).toBeUndefined();
  });

  it("takes the background check's word until it has half a minute of its own", () => {
    const busy = { cpu: 90, cpuTemp: 99 };
    expect(levels(snap(), { cpu: flat(90, 10) }, undefined, busy).cpu).toBe("high");
    expect(problems(snap(), {}, "c", undefined, busy).map((p) => p.title)).toEqual(["Running hot", "CPU is busy"]);
    // A load that ended just before the screen opened does not linger.
    expect(levels(snap(), { cpu: flat(5, 10) }, undefined, busy).cpu).toBe("normal");
    // Once its own readings cover the time, they decide: the load has gone.
    expect(levels(snap(), { cpu: flat(5, 40) }, undefined, busy).cpu).toBe("normal");
  });

  it("trusts macOS about memory, not the share in use", () => {
    const memory = { total: 100, used: 99, available: 1 };
    expect(levels(snap({ memory: ok({ ...memory, pressure: "normal" }) }), { memory: flat(99, 60) }).memory).toBe(
      "normal",
    );
    expect(levels(snap({ memory: ok(memory) }), { memory: flat(99, 60) }).memory).toBe("critical");
  });

  it("judges disks by free space too, and leads with the one in trouble", () => {
    const big = volume(3800e9, 4000e9, { mount: "/data", name: "Big" });
    const full = volume(98e9, 100e9, { mount: "/x", name: "Full" });
    const root = volume(50e9, 100e9);
    expect(levels(snap({ volumes: ok([big]) }), {}).disk).toBe("high");
    expect(mainVolume([root, big, full])?.name).toBe("Full");
    expect(mainVolume([volume(10e9, 100e9, { mount: "/x" }), root])?.mount).toBe("/");
    expect(mainVolume([root, { ...full, network: true }])?.mount).toBe("/");
    expect(mainVolume([root, { ...full, image: true }])?.mount).toBe("/");
  });

  it("warns about a disk with no space left, unless it is mounted read-only", () => {
    const full = volume(100e9, 100e9, { mount: "/x", name: "Full" });
    expect(levels(snap({ volumes: ok([full]) }), {}).disk).toBe("critical");
    expect(levels(snap({ volumes: ok([{ ...full, readOnly: true }]) }), {}).disk).toBe("normal");
  });

  it("puts the critical problem first and names the cause", () => {
    const s = snap({
      volumes: ok([volume(91e9, 100e9)]),
      memory: ok({ total: 100, used: 99, available: 1, pressure: "critical" }),
      processes: ok([
        { pid: 1, name: "small", cpu: 0, memory: 1 },
        { pid: 2, name: "Big App", cpu: 0, memory: 8 * 1024 ** 3 },
      ]),
    });
    const list = problems(s, {});
    expect(list.map((p) => p.subject)).toEqual(["memory", "disk"]);
    expect(list[0].detail).toContain("Big App uses 8.0 GB");
  });

  it("only worries about the battery when it is draining", () => {
    const battery = { percent: 8, charging: false, onAc: true };
    expect(levels(snap({ battery: ok(battery) }), {}).battery).toBe("normal");
    expect(levels(snap({ battery: ok({ ...battery, onAc: false }) }), {}).battery).toBe("critical");
  });

  it("keeps about a minute of history", () => {
    let h: History = {};
    for (let i = 0; i < 200; i++)
      h = record(h, snap({ receivedAt: i * 1000, memory: ok({ total: 100, used: i % 100, available: 0 }) }));
    expect(h.memory!.length).toBeLessThan(80);
    expect(h.memory!.at(-1)).toEqual({ at: 199_000, value: 99 });
    expect(h.cpu).toBeUndefined();
  });
});
