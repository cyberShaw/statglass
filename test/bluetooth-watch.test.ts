import { describe, expect, it } from "vitest";
import { watchBluetooth } from "../src/alerts/bluetooth-watch";
import type { Bluetooth } from "../src/parsers/bluetooth";

const pods = (percent: number, charging = false, connected = true): Bluetooth => ({
  on: true,
  devices: [{ name: "AirPods", connected, battery: [{ label: "Left", percent, charging }] } as Bluetooth["devices"][0]],
});

describe("Bluetooth battery alerts", () => {
  it("tells once when low, again when very low, and not again after", () => {
    let r = watchBluetooth({}, pods(30));
    expect(r.alerts).toEqual([]);
    r = watchBluetooth(r.state, pods(18));
    expect(r.alerts.map((a) => [a.title, a.level])).toEqual([["AirPods, left at 18%", "high"]]);
    r = watchBluetooth(r.state, pods(15));
    expect(r.alerts).toEqual([]);
    r = watchBluetooth(r.state, pods(9));
    expect(r.alerts.map((a) => a.level)).toEqual(["critical"]);
    r = watchBluetooth(r.state, pods(8));
    expect(r.alerts).toEqual([]);
  });
  it("does not tell twice for a battery that wavers around 20%, nor while charging", () => {
    let r = watchBluetooth({}, pods(20));
    r = watchBluetooth(r.state, pods(21));
    r = watchBluetooth(r.state, pods(20));
    expect(r.alerts).toEqual([]);
    expect(watchBluetooth({}, pods(5, true)).alerts).toEqual([]);
  });
  it("starts over once charged, and stays quiet for a device that is away", () => {
    let r = watchBluetooth({}, pods(15));
    r = watchBluetooth(r.state, pods(15, false, false));
    r = watchBluetooth(r.state, pods(15));
    expect(r.alerts).toEqual([]);
    r = watchBluetooth(r.state, pods(80));
    r = watchBluetooth(r.state, pods(19));
    expect(r.alerts).toHaveLength(1);
  });
});
