import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import { batteryLevel } from "../src/charts/bluetooth";
import { batteryRows, parseBluetooth } from "../src/parsers/bluetooth";

// Made up from the keys Stats reads: no device with a battery was connected when this was written.
const profiler = readFileSync(`${__dirname}/fixtures/bluetooth-handmade.json`, "utf8");
const ioreg = `+-o AppleDeviceManagementHIDEventService  <class AppleDeviceManagementHIDEventService, id 0x1, registered>
    {
      "BatteryPercent" = 47
      "BluetoothDevice" = Yes
      "Product" = "Magic Trackpad"
      "DeviceAddress" = "aa-00-00-00-00-01"
    }
+-o AppleDeviceManagementHIDEventService  <class AppleDeviceManagementHIDEventService, id 0x2, registered>
    {
      "BatteryPercent" = 90
      "Product" = "A keyboard on a cable"
    }
`;
const entry = (body: string) => `<?xml version="1.0"?>\n<plist version="1.0">\n<dict>${body}</dict>\n</plist>\n`;
const part = (id: string, n: number, charging: boolean) =>
  `<dict><key>Part Identifier</key><string>${id}</string><key>Current Capacity</key><integer>${n}</integer><key>Is Charging</key><${charging}/></dict>`;
const own = entry(
  "<key>BatteryPacks</key><array><dict><key>PackID</key><integer>0</integer></dict></array><key>Current Capacity</key><integer>100</integer><key>Name</key><string>InternalBattery-0</string>",
);
const buds = (id: string, rest: string) =>
  entry(
    `<key>Accessory Identifier</key><string>AA:00:00:00:00:02</string><key>Group Identifier</key><string>g</string><key>Name</key><string>Pocket &amp; Buds</string><key>Part Identifier</key><string>${id}</string>${rest}`,
  );

describe("Bluetooth batteries", () => {
  it("joins the three commands by address", () => {
    const b = parseBluetooth(profiler, ioreg, own)!;
    expect(b.on).toBe(true);
    expect(b.devices.map((d) => [d.name, d.connected])).toEqual([
      ["Desk Trackpad", true],
      ["Pocket Buds", true],
      ["Old Speaker", true],
      ["Game Pad", false],
      ["A Phone", false],
    ]);
    expect(b.devices[0].battery).toEqual([{ percent: 47 }]);
    expect(b.devices[1].battery.map((p) => p.label)).toEqual(["Left", "Right", "Case"]);
    expect(b.devices[2].battery).toEqual([]);
    expect(batteryRows(b).map((r) => r.label)).toEqual([
      "Pocket Buds, left",
      "Desk Trackpad",
      "Pocket Buds, case",
      "Pocket Buds, right",
    ]);
  });

  it("takes the parts and charging from pmset", () => {
    const pmset =
      own +
      buds(
        "Combined",
        `<key>Current Capacity</key><integer>55</integer><key>Combined Parts</key><array>${part("Left", 55, false)}${part("Right", 60, true)}</array>`,
      ) +
      buds("Case", "<key>Current Capacity</key><integer>12</integer><key>Is Charging</key><true/>");
    expect(parseBluetooth(profiler, "", pmset)!.devices[1].battery).toEqual([
      { label: "Left", percent: 55, charging: false },
      { label: "Right", percent: 60, charging: true },
      { label: "Case", percent: 12, charging: true },
    ]);
  });

  it("keeps a pair that comes as one figure", () => {
    const pmset =
      buds("Combined", "<key>Current Capacity</key><integer>70</integer>") +
      buds("Case", "<key>Current Capacity</key><integer>30</integer>");
    expect(parseBluetooth(profiler, "", pmset)!.devices[1].battery).toEqual([
      { percent: 70 },
      { label: "Case", percent: 30 },
    ]);
  });

  it("never takes this Mac's own battery for a device", () => {
    expect(parseBluetooth(profiler, "", own)!.devices).toHaveLength(5);
  });

  it("copes with nothing at all", () => {
    expect(parseBluetooth("", "", "")).toBeUndefined();
    expect(parseBluetooth('{"SPBluetoothDataType":[]}', "", "")).toBeUndefined();
    const off = '{"SPBluetoothDataType":[{"controller_properties":{"controller_state":"attrib_off"}}]}';
    expect(parseBluetooth(off, "", "")).toEqual({ on: false, devices: [] });
  });

  it("does not warn about one that is charging", () => {
    expect(batteryLevel({ percent: 8, charging: true })).toBe("normal");
    expect(batteryLevel({ percent: 8 })).toBe("critical");
    expect(batteryLevel({ percent: 20 })).toBe("high");
  });
});
