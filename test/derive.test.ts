import { describe, expect, it } from "vitest";
import { derive, isPhysicalDisk, isPhysicalInterface } from "../src/core/derive";
import { type CpuTicks, type Sample, REASON, emptySample, ok } from "../src/core/snapshot";

const ticks = (user: number, system: number, idle: number, cluster?: CpuTicks["cluster"]): CpuTicks => ({
  user,
  system,
  idle,
  cluster,
});
const sample = (at: number, over: Partial<Sample>): Sample => ({ ...emptySample(at), ...over });

describe("cpu", () => {
  it("waits for a second sample instead of showing a number", () => {
    const s = derive(undefined, sample(1000, { cpu: ok({ cores: [ticks(1, 1, 8)] }) }), 5);
    expect(s.cpu).toEqual({ ok: false, reason: REASON.collecting });
  });

  it("works out total, per core and per cluster use", () => {
    const a = sample(1000, { cpu: ok({ cores: [ticks(0, 0, 0, "super"), ticks(0, 0, 0, "efficiency")] }) });
    const b = sample(2000, { cpu: ok({ cores: [ticks(60, 20, 20, "super"), ticks(0, 10, 90, "efficiency")] }) });
    const cpu = derive(a, b, 5).cpu;
    expect(cpu).toEqual({
      ok: true,
      value: {
        usage: 45,
        user: 30,
        system: 15,
        cores: [
          { usage: 80, cluster: "super" },
          { usage: 10, cluster: "efficiency" },
        ],
        clusters: { super: 80, efficiency: 10 },
      },
    });
  });

  it("passes through percentages from sources that have no ticks", () => {
    const s = derive(undefined, sample(1, { cpu: ok({ cores: [], percent: { user: 12, system: 5 } }) }), 5);
    expect(s.cpu.ok && s.cpu.value.usage).toBe(17);
  });

  it("starts over after a reboot", () => {
    const a = sample(1000, { cpu: ok({ cores: [ticks(500, 500, 500)] }) });
    const b = sample(2000, { cpu: ok({ cores: [ticks(5, 5, 5)] }) });
    expect(derive(a, b, 5).cpu.ok).toBe(false);
  });
});

describe("disk and network rates", () => {
  const at = (t: number, rx: number, read: number) =>
    sample(t, {
      net: ok([
        { iface: "en0", rx, tx: rx / 2 },
        { iface: "utun4", rx, tx: 0 },
      ]),
      diskIo: ok([
        { device: "disk0", read, write: 0 },
        { device: "dm-0", read, write: 0 },
      ]),
    });

  it("uses the machine's own clock, not the time of arrival", () => {
    const s = derive(at(1000, 0, 0), at(3000, 4000, 1000), 99);
    expect(s.net.ok && s.net.value).toMatchObject({ rx: 2000, tx: 1000 });
    expect(s.diskIo.ok && s.diskIo.value).toMatchObject({ read: 500, write: 0 });
  });

  it("counts tunnels and stacked disks once, but still lists them", () => {
    const s = derive(at(1000, 0, 0), at(2000, 100, 100), 99);
    expect(s.net.ok && s.net.value.interfaces.map((i) => i.iface)).toEqual(["en0", "utun4"]);
    expect(s.net.ok && s.net.value.rx).toBe(100);
    expect(s.diskIo.ok && s.diskIo.value.read).toBe(100);
  });

  it("does not count a disk image on top of the disk that stores it", () => {
    const disks = (n: number) =>
      ok([
        { device: "disk0", read: n, write: n },
        { device: "disk8", read: n, write: n, virtual: true },
      ]);
    const s = derive(sample(1000, { diskIo: disks(0) }), sample(2000, { diskIo: disks(500) }), 99);
    expect(s.diskIo.ok && s.diskIo.value).toMatchObject({ read: 500, write: 500 });
    expect(s.diskIo.ok && s.diskIo.value.devices[1].virtual).toBe(true);
  });

  it("gives no rate across a sleep or a long stall", () => {
    expect(derive(at(1000, 0, 0), at(61_000, 9e9, 0), 99).net).toEqual({ ok: false, reason: REASON.collecting });
  });

  it("leaves out a device whose counter was reset", () => {
    const s = derive(at(1000, 500, 0), at(2000, 100, 0), 99);
    expect(s.net.ok && s.net.value.interfaces).toEqual([]);
  });

  it("keeps the reason when a value could not be read", () => {
    expect(derive(at(1000, 0, 0), emptySample(2000, "No permission"), 99).net).toEqual({
      ok: false,
      reason: "No permission",
    });
  });
});

it("tells physical devices from virtual ones", () => {
  expect(["en0", "eth0", "wlan0", "ens18", "enp3s0", "eno1"].every(isPhysicalInterface)).toBe(true);
  expect(
    ["lo", "lo0", "utun3", "awdl0", "docker0", "br-12ab", "veth9", "tailscale0", "bridge100"].some(isPhysicalInterface),
  ).toBe(false);
  expect(["disk0", "sda", "nvme0n1", "vda", "mmcblk0"].every(isPhysicalDisk)).toBe(true);
  expect(["loop3", "dm-1", "zram0", "md127"].some(isPhysicalDisk)).toBe(false);
});
