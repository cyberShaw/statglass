// What a menu bar item says beside its icon. Pure.
import type { Limits } from "../../src/alerts/limits";
import { levels, mainVolume } from "../../src/alerts/problems";
import type { Level } from "../../src/charts/theme";
import { percent, scaled, temperature, watts } from "../../src/core/format";
import { type History, gpuUsage, hottest } from "../../src/core/history";
import { type Snapshot, valueOf } from "../../src/core/snapshot";

const FIGURES = ["cpu", "gpu", "memory", "disk", "diskFree", "temperature", "network", "power", "battery"] as const;
export type Figure = (typeof FIGURES)[number];
export const isFigure = (v: unknown): v is Figure => FIGURES.includes(v as Figure);

const LABEL: Partial<Record<Figure, string>> = {
  cpu: "CPU",
  gpu: "GPU",
  memory: "MEM",
  disk: "DISK",
  battery: "BAT",
};

/** "2.1M": the menu bar has no room for "2.1 MB/s". */
function shortRate(bytes: number): string {
  const { value, unit } = scaled(bytes, 1000);
  return unit === "B" ? "0K" : `${value}${unit[0]}`;
}

export type Shown = { text: string; fill?: number; level: Level };

/** A figure as short text, how full its glass is, and how bad it is. Nothing when this Mac does not report it. */
export function figure(
  kind: Figure,
  s: Snapshot,
  h: History,
  limits: Limits,
  unit: "c" | "f" = "c",
): Shown | undefined {
  const level = levels(s, h, limits);
  const share = (v: number | undefined, l: Level): Shown | undefined =>
    v === undefined ? undefined : { text: percent(v), fill: v / 100, level: l };
  const memory = valueOf(s.memory);
  const disk = mainVolume(valueOf(s.volumes), limits);
  switch (kind) {
    case "cpu":
      return share(valueOf(s.cpu)?.usage, level.cpu);
    case "gpu":
      return share(gpuUsage(s), level.gpu);
    case "memory":
      return share(memory && (memory.used / memory.total) * 100, level.memory);
    case "disk":
      return share(disk && (disk.used / disk.total) * 100, level.disk);
    case "diskFree": {
      if (!disk) return undefined;
      const free = scaled(disk.available, 1000);
      const text = `${Number(free.value) >= 10 ? Math.round(Number(free.value)) : free.value} ${free.unit}`;
      return { text, fill: disk.used / disk.total, level: level.disk };
    }
    case "temperature": {
      const t = hottest(s, "cpu");
      return t === undefined
        ? undefined
        : { text: temperature(t, unit).replace(/ °[CF]/, "°"), fill: t / 110, level: level.temperature };
    }
    case "network": {
      const net = valueOf(s.net);
      return net && { text: `↓${shortRate(net.rx)} ↑${shortRate(net.tx)}`, level: "normal" };
    }
    case "power": {
      const w = valueOf(s.power)?.systemWatts;
      return w === undefined ? undefined : { text: watts(w).replace(" ", ""), level: "normal" };
    }
    case "battery":
      return share(valueOf(s.battery)?.percent, level.battery);
  }
}

/** One percentage stands alone. Several need their names. */
export function titleOf(list: { kind: Figure; shown: Shown }[]): string {
  const named = list.filter((x) => LABEL[x.kind]).length > 1;
  return list.map(({ kind, shown }) => (named && LABEL[kind] ? `${LABEL[kind]} ${shown.text}` : shown.text)).join("  ");
}
