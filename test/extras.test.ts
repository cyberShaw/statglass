import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import { extraScript, splitExtra } from "../src/remote/extras.sh";
import { macDns, parseNetworkInfo, signalFill, signalWord } from "../src/parsers/network-info";
import { parsePowerExtras, portName } from "../src/parsers/power-extras";

const fixture = (name: string) => readFileSync(`${__dirname}/fixtures/${name}`, "utf8");

describe("the scripts", () => {
  it("never take anything from outside and always say where they end", () => {
    for (const kind of ["network", "power", "ports", "services"] as const) {
      const s = extraScript(kind);
      expect(s).toContain(`@@extras ${kind} `);
      expect(s).toContain("@@done");
    }
  });

  it("splits sections and notices a cut-off answer", () => {
    const out = splitExtra("motd\n@@extras network Linux\n@@s a\none\n\n@@s b\ntwo\n@@done\n", "network")!;
    expect(out.system).toBe("Linux");
    expect(out.complete).toBe(true);
    expect([...out.sections]).toEqual([
      ["a", "one"],
      ["b", "two"],
    ]);
    expect(splitExtra("@@extras network Linux\n@@s a\none", "network")!.complete).toBe(false);
    expect(splitExtra("@@extras ports Linux\n@@done", "network")).toBeUndefined();
  });
});

describe("network info", () => {
  it("reads a Mac on Wi-Fi", () => {
    const r = parseNetworkInfo(fixture("extras-network-mac.txt"));
    expect(r.ok && r.value).toMatchObject({
      iface: "en0",
      router: "10.20.30.1",
      v4: ["10.20.30.16"],
      // The temporary address is left out.
      v6: ["2001:db8::1"],
      // Not the tailnet's servers, which answer only for its own names.
      dns: ["10.20.30.1", "2001:db8::1", "2001:db8::1"],
      wifi: { iface: "en0", on: true, rssi: -46, rateMbps: 650, channel: 161, ghz: 5, widthMhz: 80, generation: 5 },
    });
  });

  it("reads a Mac on a cable that also has Wi-Fi", () => {
    const r = parseNetworkInfo(fixture("extras-network-mac-ethernet.txt"));
    expect(r.ok && r.value.iface).toBe("en8");
    expect(r.ok && r.value.wifi?.iface).toBe("en0");
  });

  it("reads Linux without Wi-Fi", () => {
    const r = parseNetworkInfo(fixture("extras-network-debian.txt"));
    expect(r.ok && r.value).toEqual({
      iface: "eth0",
      router: "172.17.0.1",
      v4: ["172.17.0.2"],
      v6: [],
      dns: ["192.168.65.7"],
      wifi: undefined,
    });
  });

  it("reads Linux Wi-Fi and the servers behind systemd-resolved", () => {
    const out = [
      "@@extras network Linux",
      "@@s route",
      "default via 10.0.0.1 dev wlan0 proto dhcp metric 600",
      "@@s addr",
      "3: wlan0    inet 10.0.0.7/24 brd 10.0.0.255 scope global dynamic wlan0\\       valid_lft 1000sec",
      "3: wlan0    inet6 fe80::1/64 scope link \\       valid_lft forever",
      "4: docker0    inet 172.17.0.1/16 scope global docker0",
      "@@s dns",
      "nameserver 127.0.0.53",
      "@@s resolved",
      "Global:",
      "Link 3 (wlan0): 10.0.0.1 1.1.1.1",
      "Link 4 (docker0):",
      "@@s wifi",
      "Inter-| sta-|   Quality        |   Discarded packets               | Missed | WE",
      " face | tus | link level noise |  nwid  crypt   frag  retry   misc | beacon | 22",
      " wlan0: 0000   58.  -52.  -256        0      0      0      0     12        0",
      "@@s iw",
      "Connected to 00:11:22:33:44:55 (on wlan0)",
      "\tfreq: 5180",
      "\ttx bitrate: 866.7 MBit/s VHT-MCS 9 80MHz short GI VHT-NSS 2",
      "@@done",
    ].join("\n");
    const r = parseNetworkInfo(out);
    expect(r.ok && r.value).toMatchObject({
      iface: "wlan0",
      router: "10.0.0.1",
      v4: ["10.0.0.7"],
      dns: ["10.0.0.1", "1.1.1.1"],
      wifi: { iface: "wlan0", rssi: -52, noise: undefined, rateMbps: 866.7, ghz: 5 },
    });
  });

  it("says nothing made up when the answer is cut off", () => {
    expect(parseNetworkInfo("@@extras network Darwin\n@@s route\n").ok).toBe(false);
  });

  it("picks the general servers over supplemental ones", () => {
    const scutil = [
      "resolver #1",
      "  nameserver[0] : 100.100.100.100",
      "  flags    : Supplemental, Request A records",
      "",
      "resolver #2",
      "  domain   : corp.example",
      "  nameserver[0] : 10.9.9.9",
      "",
      "resolver #3",
      "  nameserver[0] : 9.9.9.9",
    ].join("\n");
    expect(macDns(scutil)).toEqual(["9.9.9.9"]);
  });

  it("words the signal", () => {
    expect([-40, -60, -70, -85].map(signalWord)).toEqual(["Excellent", "Good", "Fair", "Weak"]);
    expect(signalFill(-90)).toBe(0);
    expect(signalFill(-20)).toBe(1);
  });
});

describe("power extras", () => {
  it("reads the charger, its port and the energy each process uses on a Mac", () => {
    const r = parsePowerExtras(fixture("extras-power-mac-m5.txt"));
    if (!r.ok) throw new Error(r.reason);
    expect(r.value.charger).toEqual({
      watts: 90,
      volts: 20,
      amps: 4.5,
      port: "USB-C port 1",
      drawWatts: 20.517,
      wireless: undefined,
    });
    expect(r.value.users?.[0]).toEqual({ pid: 38828, name: "Orca Helper", impact: 24.5 });
    expect(r.value.users?.some((u) => u.name === "top")).toBe(false);
    // Highest first.
    const impacts = r.value.users!.map((u) => u.impact);
    expect(impacts).toEqual([...impacts].sort((a, b) => b - a));
  });

  it("leaves the port out on a Mac that does not list its ports", () => {
    const r = parsePowerExtras(fixture("extras-power-mac-m1pro.txt"));
    expect(r.ok && r.value.charger).toMatchObject({ watts: 63, volts: 19.5, amps: 3.25, port: undefined });
  });

  it("has no charger when nothing is plugged in", () => {
    const out = '@@extras power Darwin\n@@s battery\n      "ExternalConnected" = No\n@@s ports\n@@s top\n@@done';
    const r = parsePowerExtras(out);
    expect(r.ok && r.value).toEqual({ charger: undefined, users: [], usersMissing: "Could not be read" });
  });

  it("names the ports", () => {
    expect(portName("Port-USB-C@3/Power In/USB-PD")).toBe("USB-C port 3");
    expect(portName("Port-MagSafe 3@1/Power In/MagSafe")).toBe("MagSafe 3");
    expect(portName("something else")).toBeUndefined();
  });

  it("reads a Linux laptop's adapter and says Linux has nothing per process", () => {
    const out = [
      "@@extras power Linux",
      "@@s supply",
      "@@supply BAT0",
      "POWER_SUPPLY_TYPE=Battery",
      "POWER_SUPPLY_ONLINE=1",
      "@@supply AC",
      "POWER_SUPPLY_NAME=AC",
      "POWER_SUPPLY_TYPE=Mains",
      "POWER_SUPPLY_ONLINE=1",
      "@@done",
    ].join("\n");
    const r = parsePowerExtras(out);
    expect(r.ok && r.value).toEqual({
      charger: { volts: undefined, amps: undefined, watts: undefined, name: undefined },
      usersMissing: "Not measured on Linux",
    });
    const server = parsePowerExtras("@@extras power Linux\n@@s supply\n@@done");
    expect(server.ok && server.value.charger).toBeUndefined();
  });
});
