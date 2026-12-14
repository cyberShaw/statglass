import { expect, it } from "vitest";
import { clock, duration, memorySize, percent, rate, storageSize, temperature, watts } from "../src/core/format";

it("never shows a rounded value that should have rolled over", () => {
  expect(memorySize(1024 ** 2 - 1)).toBe("1.0 MB");
  expect(storageSize(999_960)).toBe("1.0 MB");
  expect(memorySize(99.96 * 1024 ** 3)).toBe("100 GB");
  expect(storageSize(999.7e9)).toBe("1.0 TB");
});

it("writes sizes the way Activity Monitor and Finder count them", () => {
  expect(memorySize(24 * 1024 ** 3)).toBe("24.0 GB");
  expect(storageSize(494_332_366_848)).toBe("494 GB");
  expect(rate(0)).toBe("0 B/s");
  expect(rate(1_250_000)).toBe("1.3 MB/s");
});

it("writes the other units", () => {
  expect([percent(99.6), percent(-3), percent(140)]).toEqual(["100%", "0%", "100%"]);
  expect([temperature(48.6), temperature(100, "f")]).toEqual(["49 °C", "212 °F"]);
  expect([watts(6.948), watts(18.2), watts(-4.25)]).toEqual(["6.9 W", "18 W", "-4.3 W"]);
  expect([clock(3632), clock(972)]).toEqual(["3.63 GHz", "972 MHz"]);
  expect([duration(45_000), duration(3_700_000), duration(273_600_000)]).toEqual(["45s", "1h 1m", "3d 4h"]);
});
