import { execFileSync } from "child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { derive } from "../src/core/derive";
import { type Frame, readFrames } from "../src/core/frames";
import { REASON } from "../src/core/snapshot";
import { parseMacos } from "../src/parsers/macos";
import { macosScript } from "../src/remote/macos.sh";

const fixture = (name: string): string => readFileSync(resolve(__dirname, "fixtures", name), "utf8");

describe("macosScript", () => {
  it("clamps ticks (1..600) and intervalSec (1..60) to safe whole numbers", () => {
    const low = macosScript({ ticks: -5, intervalSec: 0 });
    expect(low).toContain('while [ "$i" -lt 1 ]');
    expect(low).not.toContain("sleep");

    const high = macosScript({ ticks: 9999, intervalSec: 120 });
    expect(high).toContain('while [ "$i" -lt 600 ]');
    expect(high).toContain("sleep 59");

    const fractional = macosScript({ ticks: 3.7, intervalSec: Number.NaN });
    expect(fractional).toContain('while [ "$i" -lt 4 ]');
    expect(fractional).not.toContain("sleep");
  });

  it("is valid sh, and writes nothing to the machine it watches", () => {
    const script = macosScript({ ticks: 3, intervalSec: 2 });
    expect(() => execFileSync("/bin/sh", ["-n"], { input: script })).not.toThrow();
    const redirects = [...script.replace(/'[^']*'/g, "''").matchAll(/>\s*(\S+)/g)].map((m) => m[1]);
    expect(redirects.every((target) => /^\/dev\/null/.test(target))).toBe(true);
    expect(script).not.toMatch(/mktemp|\btee\b|\brm\b|sudo/);
  });
});

describe("parseMacos on real M5 capture", () => {
  const frames = readFrames(fixture("macos-m5-real.txt"));

  it("parses frame 0 and carries slow-changing host facts to frame 1", () => {
    expect(frames).toHaveLength(2);
    const r0 = parseMacos(frames[0]);
    expect(r0.sample.at).toBe(1797219038168);
    expect(r0.sample.host).toEqual({
      ok: true,
      value: {
        os: "macos",
        osName: "macOS 27.0",
        hostname: "m5-workstation.local",
        chip: "Apple M5",
        model: "Mac17,3",
        kernel: "27.0.0",
        arch: "arm64",
        bootAt: 1796383442977,
      },
    });
    expect(r0.facts.clusters).toEqual([
      { name: "Super", cores: 4 },
      { name: "Efficiency", cores: 6 },
    ]);

    const r1 = parseMacos(frames[1], r0.facts);
    expect(r1.sample.host).toEqual(r0.sample.host);

    const withoutFacts = parseMacos(frames[1]);
    expect(withoutFacts.sample.host).toEqual({ ok: false, reason: REASON.collecting });
  });

  it("computes Activity Monitor memory metrics with 16384-byte pages", () => {
    const { sample } = parseMacos(frames[0]);
    const page = 16384;
    const expectedApp = (546446 - 5376) * page;
    const expectedWired = 226357 * page;
    const expectedCompressed = 441681 * page;
    const expectedUsed = expectedApp + expectedWired + expectedCompressed;
    const expectedCached = (294111 + 5376) * page;
    const total = 25769803776;
    expect(sample.memory).toEqual({
      ok: true,
      value: {
        total,
        used: expectedUsed,
        available: total - expectedUsed,
        app: expectedApp,
        wired: expectedWired,
        compressed: expectedCompressed,
        cached: expectedCached,
        pressure: "normal",
        swapUsed: Math.round(506.38 * 1024 * 1024),
        swapTotal: 2048 * 1024 * 1024,
      },
    });
  });

  it("merges boot volume with /System/Volumes/Data, filters system mounts, and keeps /Volumes/*", () => {
    const { sample } = parseMacos(frames[0]);
    expect(sample.volumes).toEqual({
      ok: true,
      value: [
        {
          mount: "/",
          name: "Macintosh HD",
          device: "/dev/disk3s5",
          total: 482746452 * 1024,
          used: (482746452 - 72859196) * 1024,
          available: 72859196 * 1024,
        },
        {
          mount: "/Volumes/External Drive",
          name: "External Drive",
          device: "/dev/disk9s1",
          total: 83886080 * 1024,
          used: (83886080 - 2958264) * 1024,
          available: 2958264 * 1024,
        },
      ],
    });
  });

  it("parses GPU, battery, power, processes, and marks sensors as needsHelper", () => {
    const { sample } = parseMacos(frames[0]);
    expect(sample.gpus).toEqual({
      ok: true,
      value: [
        {
          name: "Apple M5",
          usage: 4,
          renderer: 4,
          tiler: 2,
          memoryUsed: 1017954304,
        },
      ],
    });
    expect(sample.battery).toEqual({
      ok: true,
      value: {
        percent: 100,
        charging: false,
        onAc: true,
        cycles: 86,
        healthPercent: 100,
        watts: 0,
        adapterWatts: 90,
      },
    });
    expect(sample.power).toEqual({ ok: true, value: { systemWatts: 4.217 } });
    expect(sample.temperatures).toEqual({ ok: false, reason: REASON.needsHelper });
    expect(sample.fans).toEqual({ ok: false, reason: REASON.needsHelper });

    expect(sample.processes.ok).toBe(true);
    if (sample.processes.ok) {
      expect(sample.processes.value).toHaveLength(40);
      expect(sample.processes.value[12]).toMatchObject({
        pid: 53784,
        ppid: 23701,
        name: "Browser Helper (Renderer)",
        user: "alex",
        cpu: 1.8,
        memory: 532416 * 1024,
      });
    }
  });

  it("derives sensible CPU, disk, and network rates across two real frames", () => {
    const r0 = parseMacos(frames[0]);
    const r1 = parseMacos(frames[1], r0.facts);
    const snap = derive(r0.sample, r1.sample, 1797219039200);

    expect(snap.cpu).toEqual({
      ok: true,
      value: {
        usage: 6,
        user: 3,
        system: 3,
        cores: [],
        clusters: {},
      },
    });

    expect(snap.diskIo.ok).toBe(true);
    if (snap.diskIo.ok) {
      expect(snap.diskIo.value.read).toBe(0);
      expect(snap.diskIo.value.write).toBeCloseTo(856064 / 1.025, 1);
      expect(snap.diskIo.value.devices.map((d) => d.device)).toEqual(["disk0", "disk6", "disk8", "disk4"]);
    }

    expect(snap.net.ok).toBe(true);
    if (snap.net.ok) {
      expect(snap.net.value.rx).toBeCloseTo(2515 / 1.025, 1);
      expect(snap.net.value.tx).toBeCloseTo(1646 / 1.025, 1);
      expect(snap.net.value.interfaces.some((i) => i.iface === "nan0")).toBe(true);
      expect(snap.net.value.interfaces.some((i) => i.iface === "utun13")).toBe(true);
    }
  });
});

describe("parseMacos on hand-made fixtures", () => {
  it("handles Intel 4096-byte pages, warning pressure, raw charging battery, and >100% CPU process", () => {
    const [frame] = readFrames(fixture("macos-handmade-intel.txt"));
    const { sample } = parseMacos(frame);

    expect(sample.host.ok && sample.host.value.arch).toBe("x86_64");
    expect(sample.memory).toEqual({
      ok: true,
      value: {
        total: 17179869184,
        app: (2097152 - 16384) * 4096,
        wired: 655360 * 4096,
        compressed: 524288 * 4096,
        used: (2097152 - 16384 + 655360 + 524288) * 4096,
        cached: (1048576 + 16384) * 4096,
        available: 17179869184 - (2097152 - 16384 + 655360 + 524288) * 4096,
        pressure: "warning",
        swapUsed: 1280.5 * 1024 * 1024,
        swapTotal: 4096 * 1024 * 1024,
      },
    });
    expect(sample.battery.ok).toBe(true);
    if (sample.battery.ok) {
      expect(sample.battery.value.percent).toBe(50);
      expect(sample.battery.value.charging).toBe(true);
      expect(sample.battery.value.onAc).toBe(true);
      expect(sample.battery.value.minutesToFull).toBe(45);
      expect(sample.battery.value.minutesToEmpty).toBeUndefined();
      expect(sample.battery.value.healthPercent).toBeCloseTo((6400 / 8790) * 100, 4);
      expect(sample.battery.value.celsius).toBe(33.5);
      expect(sample.battery.value.watts).toBe(31);
      expect(sample.battery.value.adapterWatts).toBe(96);
    }
    expect(sample.power).toEqual({ ok: false, reason: REASON.needsHelper });
    expect(sample.processes.ok && sample.processes.value[0].cpu).toBe(142.5);
  });

  it("marks the volumes `mount` reports read-only, never the system one", () => {
    const text = fixture("macos-handmade-desktop.txt").replace(
      "/System/Volumes/Data\n",
      [
        "/System/Volumes/Data",
        "/dev/disk9s1 1000 1000 0 100% /Volumes/Some App",
        "/dev/disk10s1 1000 1000 0 100% /Volumes/Full Drive",
        "@readonly",
        "/dev/disk3s1s1 on / (apfs, sealed, local, read-only, journaled)",
        "/dev/disk9s1 on /Volumes/Some App (hfs, local, nodev, nosuid, read-only, noowners, quarantine)",
        "",
      ].join("\n"),
    );
    const { sample } = parseMacos(readFrames(text)[0]);
    expect(sample.volumes.ok && sample.volumes.value.map((v) => [v.mount, v.readOnly])).toEqual([
      ["/", undefined],
      ["/Volumes/Some App", true],
      ["/Volumes/Full Drive", undefined],
    ]);
  });

  it("reports REASON.noBattery and critical pressure on a desktop Mac", () => {
    const [frame] = readFrames(fixture("macos-handmade-desktop.txt"));
    const { sample } = parseMacos(frame);

    expect(sample.battery).toEqual({ ok: false, reason: REASON.noBattery });
    expect(sample.memory.ok && sample.memory.value.pressure).toBe("critical");
    expect(sample.power).toEqual({ ok: false, reason: REASON.needsHelper });
  });

  it("converts 64-bit unsigned negative amperage via BigInt when discharging", () => {
    const [frame] = readFrames(fixture("macos-handmade-discharging.txt"));
    const { sample } = parseMacos(frame);

    expect(sample.battery.ok).toBe(true);
    if (sample.battery.ok) {
      expect(sample.battery.value.percent).toBe(68);
      expect(sample.battery.value.charging).toBe(false);
      expect(sample.battery.value.onAc).toBe(false);
      expect(sample.battery.value.minutesToEmpty).toBe(245);
      expect(sample.battery.value.minutesToFull).toBeUndefined();
      expect(sample.battery.value.healthPercent).toBeCloseTo((5120 / 6068) * 100, 4);
      expect(sample.battery.value.celsius).toBe(31.45);
      expect(sample.battery.value.watts).toBeCloseTo(-18.81, 5);
      expect(sample.battery.value.adapterWatts).toBeUndefined();
    }
    expect(sample.memory.ok && sample.memory.value.swapTotal).toBe(0);
    expect(sample.memory.ok && sample.memory.value.swapUsed).toBe(0);
    expect(sample.power).toEqual({ ok: true, value: { systemWatts: 18.42 } });
  });
});

describe("parseMacos resilience", () => {
  it("never throws on empty, cut-off, or garbage sections", () => {
    const emptyFrame: Frame = { index: 0, sections: new Map() };
    const rEmpty = parseMacos(emptyFrame);
    expect(rEmpty.sample.at).toBe(0);
    expect(rEmpty.sample.host).toEqual({ ok: false, reason: REASON.collecting });
    expect(rEmpty.sample.temperatures).toEqual({ ok: false, reason: REASON.needsHelper });
    expect(rEmpty.sample.fans).toEqual({ ok: false, reason: REASON.needsHelper });

    const garbageFrame: Frame = {
      index: 1,
      sections: new Map([
        ["clock", "not-a-number"],
        ["os", "truncated"],
        ["cpu", "us sy id"],
        ["load", "{ bad }"],
        ["mem", "Mach Virtual Memory Statistics:"],
        ["df", "Filesystem"],
        ["disk", "+-o IOBlockStorageDriver <id 0x1>"],
        ["net", "lo0 16384 <Link#1>"],
        ["gpu", ""],
        ["battery", '+-o AppleSmartBattery\n"MaxCapacity" = 0'],
        ["ps", "PID PPID %CPU RSS USER COMM"],
      ]),
    };
    const rGarbage = parseMacos(garbageFrame);
    expect(rGarbage.sample.at).toBe(0);
    expect(rGarbage.sample.host.ok).toBe(false);
    expect(rGarbage.sample.cpu).toEqual({ ok: false, reason: REASON.unreadable });
    expect(rGarbage.sample.load).toEqual({ ok: false, reason: REASON.unreadable });
    expect(rGarbage.sample.memory).toEqual({ ok: false, reason: REASON.unreadable });
    expect(rGarbage.sample.volumes).toEqual({ ok: false, reason: REASON.unreadable });
    expect(rGarbage.sample.diskIo).toEqual({ ok: false, reason: REASON.unreadable });
    expect(rGarbage.sample.net).toEqual({ ok: false, reason: REASON.unreadable });
    expect(rGarbage.sample.gpus).toEqual({ ok: false, reason: REASON.noGpu });
    expect(rGarbage.sample.battery).toEqual({ ok: false, reason: REASON.unreadable });
    expect(rGarbage.sample.processes).toEqual({ ok: false, reason: REASON.unreadable });
  });

  it("falls back to ioreg object id when BSD Name is absent at -d 1", () => {
    const frame: Frame = {
      index: 0,
      sections: new Map([
        [
          "disk",
          '+-o IOBlockStorageDriver  <class IOBlockStorageDriver, id 0x100000946>\n    "Statistics" = {"Bytes (Read)"=1234,"Bytes (Write)"=5678}',
        ],
      ]),
    };
    const { sample } = parseMacos(frame);
    expect(sample.diskIo).toEqual({ ok: true, value: [{ device: "0x100000946", read: 1234, write: 5678 }] });
  });
});
