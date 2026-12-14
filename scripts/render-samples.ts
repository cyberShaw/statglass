// Dev only. Draws the cards from recorded helper output to SVG files, to look at them outside a launcher.
// Usage: npm run samples -- <recording.jsonl> <output folder>
import { readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { cpuAlt, cpuCard } from "../src/charts/cpu";
import { chartTheme } from "../src/charts/theme";
import { derive } from "../src/core/derive";
import { type CpuTicks, type Sample, emptySample, ok } from "../src/core/snapshot";

const FACTS = [
  { label: "Temperature", value: "49 °C" },
  { label: "Super cores", value: "3.63 GHz" },
];
const [file, out] = process.argv.slice(2);
// The spike helper reports busy and total only, so "system" is left at zero here.
const samples: Sample[] = readFileSync(file, "utf8")
  .split("\n")
  .filter((l) => l.startsWith("{"))
  .map((l) => {
    const r = JSON.parse(l) as { time: number; cores: [number, number][] };
    const cores = r.cores.map(([busy, total], i): CpuTicks => {
      const cluster = i < r.cores.length - 4 ? "efficiency" : "super";
      return { user: busy, system: 0, idle: total - busy, cluster };
    });
    return { ...emptySample(r.time), cpu: ok({ cores }) };
  });
const history: { at: number; value: number }[] = [];
let cpu;
for (let i = 1; i < samples.length; i++) {
  const s = derive(samples[i - 1], samples[i], samples[i].at);
  if (s.cpu.ok) {
    cpu = s.cpu.value;
    history.push({ at: samples[i].at, value: cpu.usage });
  }
}
if (!cpu) throw new Error("No CPU readings in the recording");
const now = history[history.length - 1].at;
// Made-up heavy load, to check the status styling.
const busy = {
  ...cpu,
  usage: 94,
  user: 71,
  system: 23,
  cores: cpu.cores.map((c, i) => ({ ...c, usage: 99 - i * 1.2 })),
  clusters: { super: 90, efficiency: 96 },
};
for (const appearance of ["light", "dark"] as const) {
  const t = chartTheme(appearance, "cpu");
  const card = { cpu, history, now: now + 1200, lagMs: 1200, level: "normal" as const, facts: FACTS };
  writeFileSync(join(out, `cpu-${appearance}.svg`), cpuCard(t, card));
  writeFileSync(
    join(out, `cpu-high-${appearance}.svg`),
    cpuCard(t, {
      ...card,
      cpu: busy,
      level: "high",
      history: history.map((h, i) => ({ ...h, value: Math.min(98, 40 + i * 1.4 + (h.value % 9)) })),
    }),
  );
  if (appearance === "light") console.log(cpuAlt(card));
}
