import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import { derive } from "../src/core/derive";
import { REASON, type Sample, valueOf } from "../src/core/snapshot";
import { type HelperFacts, parseHelper } from "../src/parsers/helper";

const lines = readFileSync(`${__dirname}/fixtures/helper-m5.txt`, "utf8").trim().split("\n");

function play() {
  let facts: HelperFacts | undefined;
  const samples: Sample[] = [];
  for (const line of lines) {
    const r = parseHelper(line, facts);
    if (!r) continue;
    facts = r.facts;
    samples.push(r.sample);
  }
  return samples;
}

describe("helper frames", () => {
  const samples = play();
  const last = derive(samples[2], samples[3], samples[3].at);

  it("reads every frame and skips the closing word", () => expect(samples).toHaveLength(4));

  it("works out load per core type", () => {
    const cpu = valueOf(last.cpu)!;
    expect(cpu.cores).toHaveLength(10);
    expect(Object.keys(cpu.clusters).sort()).toEqual(["efficiency", "super"]);
    expect(cpu.usage).toBeGreaterThan(0);
    expect(cpu.usage).toBeLessThanOrEqual(100);
    expect(cpu.mhz?.super).toBeGreaterThan(1000);
  });

  it("carries forward what is not sent every time", () => {
    expect(JSON.parse(lines[1]).volumes).toBeUndefined();
    expect(valueOf(last.volumes)?.[0].mount).toBe("/");
    expect(valueOf(last.health)?.[0].lifePercent).toBeGreaterThan(0);
    expect(valueOf(last.host)?.osName).toBe("macOS 27.0");
    for (const s of samples) {
      expect(s.processes.ok).toBe(true);
      expect(s.temperatures.ok).toBe(true);
    }
  });

  it("says there are no fans instead of showing zero", () =>
    expect(last.fans).toEqual({ ok: false, reason: REASON.noFans }));

  it("leaves out a neural engine reading macOS does not give", () => {
    const power = valueOf(last.power)!;
    expect(power.cpuWatts).toBeGreaterThan(0);
    expect("aneWatts" in power).toBe(false);
  });

  it("ignores broken lines", () => {
    expect(parseHelper("done")).toBeUndefined();
    expect(parseHelper('{"time":1,"cores":[')).toBeUndefined();
    expect(parseHelper('{"cores":[]}')).toBeUndefined();
    const odd = parseHelper(
      '{"time":1,"memory":{"total":"x"},"gpus":[],"watts":{"cpu":null},"processes":[{"pid":1}]}',
    )!;
    expect(odd.sample.memory.ok).toBe(false);
    expect(odd.sample.power.ok).toBe(false);
    expect(valueOf(odd.sample.processes)).toEqual([]);
  });
});
