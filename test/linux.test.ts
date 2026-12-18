import { execFileSync } from "child_process";
import { readFileSync } from "fs";
import { resolve } from "path";
import { describe, expect, it } from "vitest";
import { derive } from "../src/core/derive";
import { readFrames } from "../src/core/frames";
import { type Sample, REASON } from "../src/core/snapshot";
import { parseLinux } from "../src/parsers/linux";
import { linuxScript } from "../src/remote/linux.sh";

const fixture = (name: string): string => readFileSync(resolve(__dirname, "fixtures", name), "utf8");

describe("linuxScript", () => {
  it("clamps ticks and intervalSec to safe whole numbers", () => {
    const low = linuxScript({ ticks: -5.9, intervalSec: 0 });
    expect(low).toContain('while [ "$i" -lt 1 ]');
    expect(low).toContain("sleep 1\n");

    const high = linuxScript({ ticks: 999.8, intervalSec: 120.4 });
    expect(high).toContain('while [ "$i" -lt 600 ]');
    expect(high).toContain("sleep 60\n");

    const bad = linuxScript({ ticks: Number.NaN, intervalSec: Number.POSITIVE_INFINITY });
    expect(bad).toContain('while [ "$i" -lt 1 ]');
    expect(bad).toContain("sleep 1\n");
  });

  it("is valid sh, and puts a time limit on everything that can hang", () => {
    const script = linuxScript({ ticks: 30, intervalSec: 2 });
    expect(() => execFileSync("/bin/dash", ["-n"], { input: script })).not.toThrow();
    expect(script).toContain("$limit $df_cmd");
    expect(script).toContain("$limit nvidia-smi");
    expect(script).toContain("$limit docker ps");
    expect(script).not.toMatch(/mktemp|\btee\b|\brm\b|sudo/);
    expect(script).toContain("LC_ALL=C");
    expect(script).toContain("/usr/sbin");
    expect(script).toContain("/sbin");
    expect(script).not.toMatch(/\[\[|<<<|echo -e|^[ \t]*local\b|^[ \t]*source\b/m);
    expect(script).toContain('[ "$i" -lt 30 ] || break\n  sleep 2');
    expect(script).toContain("printf '@@frame %d\\n' \"$i\" || exit 0");
    expect(script).toContain("printf '@@end\\n' || exit 0");
  });
});

/** Each recording has an idle shell-started sleep and one loop using a full core. */
function expectRunaway(sample: Sample, user: string | undefined) {
  const list = sample.processes.ok ? sample.processes.value : [];
  expect(list[0]).toMatchObject({ name: "sh" });
  expect(list[0].cpu).toBeGreaterThan(85);
  expect(list[0].cpu).toBeLessThan(115);
  expect(list[0].user).toBe(user);
  expect(list.some((p) => p.name === "sleep" && p.cpu === 0)).toBe(true);
  // The collector's own commands never show up.
  expect(list.some((p) => /^(awk|cat|sort|head)$/.test(p.name))).toBe(false);
}

describe("real container fixtures", () => {
  it("parses two frames from debian:stable-slim and derives sensible rates", () => {
    const frames = readFrames(fixture("linux-debian.txt"));
    expect(frames).toHaveLength(2);

    const f0 = parseLinux(frames[0]);
    const f1 = parseLinux(frames[1], f0.facts);

    expect(f0.sample.at).toBeGreaterThan(0);
    expect(f0.sample.host).toMatchObject({
      ok: true,
      value: {
        os: "linux",
        osName: "Debian GNU/Linux 13 (trixie)",
        hostname: "box",
        kernel: "6.10.14-linuxkit",
        arch: "aarch64",
      },
    });
    // Frame 1 omits @os/@cpuinfo and inherits host from LinuxFacts.
    expect(frames[1].sections.has("os")).toBe(false);
    expect(f1.sample.host).toEqual(f0.sample.host);

    // Overlay on "/" is kept; tmpfs and the single files Docker mounts under /etc are dropped.
    expect(f0.sample.volumes.ok).toBe(true);
    if (f0.sample.volumes.ok) {
      expect(f0.sample.volumes.value.map((v) => v.mount)).toEqual(["/"]);
      expect(f0.sample.volumes.value[0].used).toBe(
        f0.sample.volumes.value[0].total - f0.sample.volumes.value[0].available,
      );
    }

    // Whole disks vda/vdb kept, vda1 partition and idle ram/loop/nbd omitted.
    expect(f0.sample.diskIo.ok).toBe(true);
    if (f0.sample.diskIo.ok) {
      expect(f0.sample.diskIo.value.map((d) => d.device)).toEqual(["vda", "vdb"]);
    }

    // Containers have no GPU, battery, fans or hwmon/thermal sensors.
    expect(f0.sample.gpus).toEqual({ ok: false, reason: REASON.noGpu });
    expect(f0.sample.battery).toEqual({ ok: false, reason: REASON.noBattery });
    expect(f0.sample.fans).toEqual({ ok: false, reason: REASON.noFans });
    expect(f0.sample.temperatures).toEqual({ ok: false, reason: REASON.notReported });

    // No ps in this image, so there are no user names, but the numbers still work.
    expectRunaway(f1.sample, undefined);

    const snap = derive(f0.sample, f1.sample, 999_999);
    expect(snap.cpu.ok).toBe(true);
    if (snap.cpu.ok) {
      expect(snap.cpu.value.usage).toBeGreaterThanOrEqual(0);
      expect(snap.cpu.value.usage).toBeLessThanOrEqual(100);
      expect(snap.cpu.value.cores).toHaveLength(10);
    }
    expect(snap.diskIo.ok).toBe(true);
    if (snap.diskIo.ok) {
      expect(snap.diskIo.value.write).toBeGreaterThanOrEqual(0);
      expect(snap.diskIo.value.read).toBeGreaterThanOrEqual(0);
    }
    expect(snap.net.ok).toBe(true);
    if (snap.net.ok) {
      expect(snap.net.value.rx).toBeGreaterThanOrEqual(0);
      expect(snap.net.value.interfaces.some((n) => n.iface === "eth0")).toBe(true);
    }
  });

  it("parses alpine:latest, where everything is BusyBox", () => {
    const frames = readFrames(fixture("linux-alpine.txt"));
    expect(frames).toHaveLength(2);

    const f0 = parseLinux(frames[0]);
    const f1 = parseLinux(frames[1], f0.facts);

    expect(f0.sample.host).toMatchObject({
      ok: true,
      value: { os: "linux", osName: "Alpine Linux v3.25", hostname: "box" },
    });
    expectRunaway(f1.sample, "root");

    const snap = derive(f0.sample, f1.sample, 1);
    expect(snap.cpu.ok).toBe(true);
    expect(snap.net.ok).toBe(true);
    expect(snap.diskIo.ok).toBe(true);
  });

  it("parses debian with procps ps", () => {
    const frames = readFrames(fixture("linux-debian-procps.txt"));
    const f0 = parseLinux(frames[0]);
    const f1 = parseLinux(frames[1], f0.facts);

    expectRunaway(f1.sample, "root");
    const snap = derive(f0.sample, f1.sample, 1);
    expect(snap.cpu.ok).toBe(true);
  });
});

describe("hand-made hardware and edge-case fixtures", () => {
  it("parses workstation with hwmon sensors, fans, NVIDIA GPUs, disks, spaced mounts and containers", () => {
    const frames = readFrames(fixture("linux-handmade-workstation.txt"));
    const f0 = parseLinux(frames[0]);
    const f1 = parseLinux(frames[1], f0.facts);

    expect(f0.sample.at).toBe(12_345_670);
    expect(f0.sample.host).toMatchObject({
      ok: true,
      value: {
        os: "linux",
        osName: "Ubuntu 24.04.1 LTS",
        hostname: "ws-rig-01",
        chip: "AMD Ryzen 7 7800X3D 8-Core Processor",
        model: "MS-7E12",
        bootAt: 1797206220 * 1000,
      },
    });

    // CPU tick summation: user = user + nice, system = system + irq + softirq + steal, idle = idle + iowait.
    expect(f0.sample.cpu.ok).toBe(true);
    if (f0.sample.cpu.ok) {
      expect(f0.sample.cpu.value.total).toEqual({
        user: 125_000,
        system: 33_500,
        idle: 904_000,
      });
      expect(f0.sample.cpu.value.cores).toHaveLength(8);
      expect(f0.sample.cpu.value.averageMhz).toBe(4200);
    }

    // Memory & PSI pressure thresholds.
    expect(f0.sample.memory).toEqual({
      ok: true,
      value: {
        total: 32_872_448 * 1024,
        used: (32_872_448 - 22_000_000) * 1024,
        available: 22_000_000 * 1024,
        cached: (8_000_000 + 512_000 + 488_000) * 1024,
        pressure: "normal",
        swapTotal: 8_388_608 * 1024,
        swapUsed: 388_608 * 1024,
      },
    });
    expect(f1.sample.memory.ok && f1.sample.memory.value.pressure).toBe("warning");

    // Volumes: dedupes /dev/nvme0n1p2 bind mount, keeps spaced mount & long device, excludes tmpfs/devtmpfs/squashfs/non-root overlay.
    expect(f0.sample.volumes.ok).toBe(true);
    if (f0.sample.volumes.ok) {
      expect(f0.sample.volumes.value.map((v) => v.mount)).toEqual(["/", "/mnt/media vault"]);
      expect(f0.sample.volumes.value[1].device).toBe("/dev/mapper/vg0-data_logical_volume_extra_long");
      expect(f0.sample.volumes.value[1].name).toBe("media vault");
    }

    // Disks: whole disks only (nvme0n1, sda, mmcblk0, dm-0), 512-byte sectors.
    expect(f0.sample.diskIo.ok).toBe(true);
    if (f0.sample.diskIo.ok) {
      expect(f0.sample.diskIo.value.map((d) => d.device)).toEqual(["nvme0n1", "sda", "mmcblk0", "dm-0"]);
      expect(f0.sample.diskIo.value[0]).toEqual({
        device: "nvme0n1",
        read: 1_000_000 * 512,
        write: 2_000_000 * 512,
      });
    }

    // hwmon temps & fans.
    expect(f0.sample.temperatures).toEqual({
      ok: true,
      value: [
        { name: "k10temp Tctl", group: "cpu", celsius: 54.25 },
        { name: "k10temp Tccd1", group: "cpu", celsius: 49.5 },
        { name: "nvme Composite", group: "storage", celsius: 38.9 },
        { name: "spd5118 Sensor 1", group: "memory", celsius: 34.5 },
        { name: "nct6775 Motherboard", group: "other", celsius: 31 },
      ],
    });
    expect(f0.sample.fans).toEqual({
      ok: true,
      value: [
        { name: "CPU Fan", rpm: 1350, min: 400, max: 2400 },
        { name: "Chassis Fan 1", rpm: 880, min: 300, max: 1800 },
      ],
    });

    // NVIDIA GPUs including [N/A] and [Not Supported] fields left undefined.
    expect(f0.sample.gpus).toEqual({
      ok: true,
      value: [
        {
          name: "NVIDIA GeForce RTX 4080",
          usage: 42,
          memoryUsed: 4096 * 1024 * 1024,
          memoryTotal: 16376 * 1024 * 1024,
          celsius: 58,
          watts: 185.5,
          mhz: 2205,
        },
        {
          name: "NVIDIA T400",
          memoryUsed: 512 * 1024 * 1024,
          memoryTotal: 4096 * 1024 * 1024,
          celsius: 47,
          mhz: 1400,
        },
      ],
    });
    expect(f0.sample.power).toEqual({ ok: true, value: { gpuWatts: 185.5 } });

    // Processes with spaces in comm.
    expect(f0.sample.processes.ok).toBe(true);
    if (f0.sample.processes.ok) {
      expect(f0.sample.processes.value.find((p) => p.pid === 2400)).toMatchObject({
        ppid: 2100,
        name: "Web Content",
        user: "alex",
        memory: 131072 * 1024,
      });
    }

    // 390 of the 1600 ticks on 8 cores, however long it has been running. A new process counts from its start.
    expect(f1.sample.processes.ok && f1.sample.processes.value).toEqual([
      { pid: 2100, ppid: 1, name: "python3", user: "alex", cpu: 195, memory: 131072 * 4096 },
      { pid: 2500, ppid: 1, name: "late arrival", cpu: 6, memory: 900 * 4096 },
    ]);

    // Containers on frame 0 and carried forward onto frame 1.
    expect(f0.sample.containers).toEqual({
      ok: true,
      value: [
        { id: "a1b2c3d4e5f6", name: "postgres-db", image: "postgres:16-alpine", state: "running" },
        { id: "f6e5d4c3b2a1", name: "redis-cache", image: "redis:7", state: "exited" },
      ],
    });
    expect(f1.sample.containers).toEqual(f0.sample.containers);

    // Derive between frame 0 and frame 1 (2s gap).
    const snap = derive(f0.sample, f1.sample, 5000);
    expect(snap.cpu.ok).toBe(true);
    if (snap.cpu.ok) {
      // Total ticks: dUser=400, dSys=100, dIdle=1100 => total=1600 => usage = 500/1600 = 31.25%
      expect(snap.cpu.value.usage).toBeCloseTo(31.25, 2);
      expect(snap.cpu.value.user).toBeCloseTo(25, 2);
      expect(snap.cpu.value.system).toBeCloseTo(6.25, 2);
    }
    expect(snap.diskIo.ok).toBe(true);
    if (snap.diskIo.ok) {
      // nvme0n1: +4000 read sectors (+2,048,000 B) and +2000 write sectors (+1,024,000 B) over 2s.
      expect(snap.diskIo.value.read).toBe(1_024_000);
      expect(snap.diskIo.value.write).toBe(512_000);
    }
    expect(snap.net.ok).toBe(true);
    if (snap.net.ok) {
      expect(snap.net.value.rx).toBe(100_000);
      expect(snap.net.value.tx).toBe(25_000);
    }
  });

  it("marks volumes mounted read-only", () => {
    const text = fixture("linux-handmade-laptop.txt").replace(
      "/dev/sda1 /media/user/My\\040Drive exfat rw,relatime",
      "/dev/sda1 /media/user/My\\040Drive exfat ro,relatime",
    );
    const volumes = parseLinux(readFrames(text)[0]).sample.volumes;
    expect(volumes.ok && volumes.value.map((v) => [v.mount, v.readOnly])).toEqual([
      ["/", undefined],
      ["/media/user/My Drive", true],
    ]);
  });

  it("parses ARM laptop with device-tree, legacy meminfo, df -kP + mounts, battery, AMD GPU and BusyBox process deltas", () => {
    const frames = readFrames(fixture("linux-handmade-laptop.txt"));
    const f0 = parseLinux(frames[0]);
    const f1 = parseLinux(frames[1], f0.facts);

    expect(f0.sample.host).toMatchObject({
      ok: true,
      value: {
        os: "linux",
        osName: "PostmarketOS 24.06",
        chip: "Rockchip RK3588",
        model: "Pinebook Pro Demo",
      },
    });

    // Legacy meminfo fallback: available = MemFree + cached.
    expect(f0.sample.memory).toEqual({
      ok: true,
      value: {
        total: 8_192_000 * 1024,
        available: 4_100_000 * 1024,
        used: 4_092_000 * 1024,
        cached: 2_100_000 * 1024,
        pressure: "critical",
        swapTotal: 2_097_152 * 1024,
        swapUsed: 1_048_576 * 1024,
      },
    });

    // df -kP + /proc/mounts decoding \040.
    expect(f0.sample.volumes).toEqual({
      ok: true,
      value: [
        {
          mount: "/",
          name: "/",
          fs: "ext4",
          device: "/dev/mmcblk0p2",
          total: 119_537_664 * 1024,
          used: 40_000_000 * 1024,
          available: 79_537_664 * 1024,
        },
        {
          mount: "/media/user/My Drive",
          name: "My Drive",
          fs: "exfat",
          device: "/dev/sda1",
          total: 244_190_208 * 1024,
          used: 100_000_000 * 1024,
          available: 144_190_208 * 1024,
        },
      ],
    });

    // Thermal fallback.
    expect(f0.sample.temperatures).toEqual({
      ok: true,
      value: [
        { name: "soc-thermal", group: "cpu", celsius: 51.2 },
        { name: "gpu-thermal", group: "gpu", celsius: 48.5 },
      ],
    });

    // Battery: discharging in f0 (hidpp_battery_0 ignored), charging on AC in f1.
    expect(f0.sample.battery).toEqual({
      ok: true,
      value: {
        percent: 72,
        charging: false,
        onAc: false,
        minutesToEmpty: 180,
        cycles: 145,
        healthPercent: 96,
        celsius: 31.2,
        watts: -12,
      },
    });
    expect(f0.sample.power).toEqual({ ok: true, value: { systemWatts: 12, gpuWatts: 8.5 } });

    expect(f1.sample.battery).toEqual({
      ok: true,
      value: {
        percent: 73,
        charging: true,
        onAc: true,
        minutesToFull: 30,
        cycles: 145,
        healthPercent: 96,
        celsius: 32,
        watts: 23,
        adapterWatts: 65,
      },
    });
    expect(f1.sample.power).toEqual({ ok: true, value: { gpuWatts: 9 } });

    // AMD GPU name carried forward onto frame 1 even when omitted.
    expect(f1.sample.gpus).toEqual({
      ok: true,
      value: [
        {
          name: "AMD Radeon Graphics",
          usage: 40,
          memoryUsed: 600_000_000,
          memoryTotal: 2_147_483_648,
          celsius: 50.5,
          watts: 9,
          mhz: 1350,
        },
      ],
    });

    // BusyBox process interval CPU%: total CPU delta = 150 + 50 + 600 = 800 ticks across 4 cores.
    // PID 210 (sway) delta = (1120+230) - (1000+200) = 150 ticks => (150/800)*4*100 = 75%.
    // PID 1 (sh) delta = 0 ticks => 0%.
    expect(f1.sample.processes.ok).toBe(true);
    if (f1.sample.processes.ok) {
      expect(f1.sample.processes.value[0]).toEqual({
        pid: 210,
        ppid: 1,
        name: "sway",
        user: "demo",
        cpu: 75,
        memory: 4096 * 4096,
      });
      const worker = f1.sample.processes.value.find((p) => p.pid === 310);
      expect(worker?.name).toBe("worker (bg)");
      expect(worker?.cpu).toBe(0);
    }
  });

  it("never throws on empty, cut-off or garbage frames and reports honest missing reasons", () => {
    const empty = parseLinux({ index: 0, sections: new Map() });
    expect(empty.sample.at).toBe(0);
    expect(empty.sample.host).toEqual({ ok: false, reason: REASON.notReported });
    expect(empty.sample.cpu).toEqual({ ok: false, reason: REASON.notReported });
    expect(empty.sample.memory).toEqual({ ok: false, reason: REASON.notReported });
    expect(empty.sample.containers).toEqual({ ok: false, reason: REASON.notReported });

    const garbage = parseLinux({
      index: 0,
      sections: new Map([
        ["clock", "not-a-number"],
        ["cpu", "cpu broken line\ncpu0 -1 0 0 0"],
        ["load", "abc"],
        ["mem", "MemTotal: 0 kB"],
        ["df", "garbled"],
        ["disk", "1 0 sda bad"],
        ["net", "eth0: nope"],
        ["temp", "hwmon\tchip\ttemp1\tlbl\t999999"],
        ["fan", "fan\tchip\tfan1\tFan\t0\t0\t0"],
        ["containers", "rc=124"],
      ]),
    });
    expect(garbage.sample.at).toBe(0);
    expect(garbage.sample.host).toEqual({ ok: false, reason: REASON.notReported });
    expect(garbage.sample.cpu).toEqual({ ok: false, reason: REASON.unreadable });
    expect(garbage.sample.load).toEqual({ ok: false, reason: REASON.unreadable });
    expect(garbage.sample.memory).toEqual({ ok: false, reason: REASON.unreadable });
    expect(garbage.sample.fans).toEqual({ ok: false, reason: REASON.noFans });
    expect(garbage.sample.temperatures).toEqual({ ok: false, reason: REASON.notReported });
    expect(garbage.sample.containers).toEqual({ ok: false, reason: REASON.unreadable });

    const noBtime = parseLinux({
      index: 0,
      sections: new Map([
        ["clock", "10.00 10.00"],
        ["os", 'PRETTY_NAME="Alpine Linux v3.25"\nuname=Linux 6.6.0 aarch64'],
        ["fan", "fan\tnct6775\tfan1\tFan 1\t0\t0\t1800"],
        ["gpu", "nv: NVIDIA RTX, 0, 0, 8192, 35, 10, 300"],
      ]),
    });
    expect(noBtime.sample.host.ok && noBtime.sample.host.value.bootAt).toBeUndefined();
    expect(noBtime.sample.fans).toEqual({ ok: true, value: [{ name: "Fan 1", rpm: 0, min: 0, max: 1800 }] });
    expect(noBtime.sample.gpus).toEqual({
      ok: true,
      value: [
        {
          name: "NVIDIA RTX",
          usage: 0,
          memoryUsed: 0,
          memoryTotal: 8192 * 1024 * 1024,
          celsius: 35,
          watts: 10,
          mhz: 300,
        },
      ],
    });
  });
});
