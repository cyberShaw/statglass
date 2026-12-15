import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import { extraScript, splitExtra } from "../src/remote/extras.sh";
import { macDns, parseNetworkInfo, signalFill, signalWord } from "../src/parsers/network-info";
import { parsePowerExtras, portName } from "../src/parsers/power-extras";
import {
  expiryLevel,
  expiryText,
  expiryWarning,
  findPeer,
  parseTailscaleState,
  pathText,
} from "../src/remote/tailscale";
import { NO_SYSTEMD, parseServices, serviceCounts } from "../src/parsers/services";
import { NO_ENGINE, containerCounts, parseContainers, sizeOf } from "../src/parsers/containers";
import { containerResult, containerScript } from "../src/remote/extras.sh";
import { linuxPerformance, macPerformance } from "../src/parsers/power-extras";
import { PORT_NOTE, parsePorts, portOwners, portsText, scopeOf } from "../src/parsers/ports";

const fixture = (name: string) => readFileSync(`${__dirname}/fixtures/${name}`, "utf8");

describe("the scripts", () => {
  it("never take anything from outside and always say where they end", () => {
    for (const kind of ["network", "power", "ports", "services", "containers"] as const) {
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

describe("open ports", () => {
  const owners = (name: string, scopes: ("all" | "address" | "local")[] = ["all", "address", "local"]) => {
    const r = parsePorts(fixture(name));
    if (!r.ok) throw new Error(r.reason);
    return {
      r: r.value,
      rows: portOwners(r.value.list, scopes).map((o) => `${o.name}:${o.pid} ${portsText(o.ports)}`),
    };
  };

  it("reads netstat on a Mac, with owners whose names hold spaces", () => {
    const { r, rows } = owners("extras-ports-mac.txt", ["all"]);
    expect(r.note).toBeUndefined();
    expect(rows).toContain("ControlCenter:705 TCP 5000, 7000");
    // IPv4 and IPv6 of the same port are one row, and UDP sits beside TCP.
    expect(rows).toContain("node:51455 TCP 11470, 12470   UDP 5353");
    expect(owners("extras-ports-mac.txt", ["local"]).rows).toContain("Orca Agents:11043 TCP 55624");
    // Ports handed out for replies are not listening ones.
    expect(r.list.some((p) => p.proto === "udp" && p.port >= 49152)).toBe(false);
  });

  it("falls back to lsof when netstat shows nothing, and says what is missing", () => {
    const { r, rows } = owners("extras-ports-mac-lsof.txt");
    expect(r.note).toBe(PORT_NOTE.own);
    expect(rows).toContain("dnsmasq:766 TCP 53   UDP 53");
    expect(r.list.find((p) => p.name === "Orca")?.scope).toBe("address");
  });

  it("reads ss without root, where other users' owners are hidden", () => {
    const { r, rows } = owners("extras-ports-debian-user.txt");
    expect(r.note).toBe(PORT_NOTE.owners);
    expect(rows).toEqual(["undefined:undefined TCP 8080", "python3:133 TCP 9090"]);
  });

  it("reads BusyBox netstat", () => {
    const { r, rows } = owners("extras-ports-alpine.txt");
    expect(r.note).toBeUndefined();
    expect(rows).toEqual(["nc:7 TCP 7000"]);
  });

  it("reads ss as root, with IPv6 and a resolver bound to one interface", () => {
    const out = [
      "@@extras ports Linux",
      "@@s uid",
      "0",
      "@@s ss",
      "Netid State  Recv-Q Send-Q Local Address:Port Peer Address:PortProcess",
      'udp   UNCONN 0      0      127.0.0.53%lo:53        0.0.0.0:*    users:(("systemd-resolve",pid=500,fd=13))',
      'tcp   LISTEN 0      4096         [::]:22              [::]:*    users:(("sshd",pid=900,fd=4))',
      'tcp   LISTEN 0      4096      0.0.0.0:22           0.0.0.0:*    users:(("sshd",pid=900,fd=3))',
      'tcp   LISTEN 0      511    100.64.0.5:3000         0.0.0.0:*    users:(("node",pid=1200,fd=20))',
      "udp   UNCONN 0      0         0.0.0.0:41000       0.0.0.0:*",
      "@@done",
    ].join("\n");
    const r = parsePorts(out);
    if (!r.ok) throw new Error(r.reason);
    expect(r.value.note).toBeUndefined();
    expect(r.value.list.map((p) => `${p.scope} ${p.proto} ${p.port} ${p.name}`)).toEqual([
      "all tcp 22 sshd",
      "address tcp 3000 node",
      "local udp 53 systemd-resolve",
    ]);
  });

  it("knows who can reach an address", () => {
    expect(
      ["*", "0.0.0.0", "[::]", "::", "127.0.0.1", "::1", "127.0.0.53%lo", "10.20.30.5", "fe80::1%lo0"].map(scopeOf),
    ).toEqual(["all", "all", "all", "all", "local", "local", "local", "address", "address"]);
  });

  it("marks the ports of the system's own programs, which are never offered for ending", () => {
    const out = [
      "@@extras ports Linux",
      "@@s uid",
      "1000",
      "@@s ss",
      'tcp LISTEN 0 5 0.0.0.0:22 0.0.0.0:* users:(("sshd",pid=900,fd=3))',
      'tcp LISTEN 0 5 0.0.0.0:3000 0.0.0.0:* users:(("node",pid=1200,fd=3))',
      "@@s system",
      "1 2 900 ",
      "@@done",
    ].join("\n");
    const r = parsePorts(out);
    expect(r.ok && r.value.list.map((p) => [p.name, !!p.system])).toEqual([
      ["sshd", true],
      ["node", false],
    ]);
  });

  it("says when the machine has no tool to ask", () => {
    expect(parsePorts("@@extras ports Linux\n@@s uid\n1000\n@@done").ok).toBe(false);
  });
});

describe("services", () => {
  it("reads launchd, where SIGKILL is how idle jobs stop and a crash is a failure", () => {
    const r = parseServices(fixture("extras-services-mac.txt"));
    if (!r.ok) throw new Error(r.reason);
    expect(r.value.manager).toBe("launchd");
    expect(serviceCounts(r.value)).toEqual({ running: 273, failed: 2, stopped: 296 });
    expect(r.value.list.find((x) => x.name === "com.logitech.manager.daemon")).toEqual({
      name: "com.logitech.manager.daemon",
      state: "failed",
      detail: "Exit code 78",
    });
    // Running again after an earlier error counts as running.
    expect(r.value.list.find((x) => x.name === "com.apple.campo")?.state).toBe("running");
    const made = parseServices(
      "@@extras services Darwin\n@@s launchctl\nPID\tStatus\tLabel\n-\t-11\ta.crash\n-\t-9\tan.idle.one\n@@done",
    );
    expect(made.ok && made.value.list).toEqual([
      { name: "a.crash", state: "failed", detail: "Crashed, SIGSEGV" },
      { name: "an.idle.one", state: "stopped" },
    ]);
  });

  it("reads systemd and leaves out units without a file", () => {
    const r = parseServices(fixture("extras-services-debian.txt"));
    if (!r.ok) throw new Error(r.reason);
    expect(serviceCounts(r.value)).toEqual({ running: 8, failed: 2, stopped: 57 });
    expect(r.value.list.filter((x) => x.state === "failed")).toEqual([
      { name: "broken", state: "failed", detail: "Always fails" },
      { name: "systemd-modules-load", state: "failed", detail: "Load Kernel Modules" },
    ]);
    expect(r.value.list.some((x) => x.name === "NetworkManager")).toBe(false);
    expect(r.value.list.find((x) => x.name === "web")).toEqual({ name: "web", state: "running", detail: "running" });
  });

  it("says so where there is no systemd", () => {
    expect(parseServices(fixture("extras-services-alpine.txt"))).toEqual({ ok: false, reason: NO_SYSTEMD });
  });
});

describe("Tailscale path and key expiry", () => {
  // Made up, with the field names of `tailscale status --json` 1.102.
  const peer = (name: string, extra: Record<string, unknown>) => ({
    HostName: name,
    DNSName: `${name}.tail0000.ts.net.`,
    TailscaleIPs: [`100.64.0.${name.length}`, "fd7a:115c:a1e0::1"],
    Online: true,
    Active: true,
    CurAddr: "",
    Relay: "fra",
    PeerRelay: "",
    KeyExpiry: "2027-01-01T00:00:00Z",
    ...extra,
  });
  const json = JSON.stringify({
    BackendState: "Running",
    Self: { HostName: "this-mac", DNSName: "this-mac.tail0000.ts.net.", TailscaleIPs: ["100.64.0.1"], CurAddr: "" },
    Peer: {
      a: peer("direct", { CurAddr: "10.20.30.5:41641" }),
      b: peer("relayed", {}),
      c: peer("asleep", { Online: false }),
      d: peer("quiet", { Active: false }),
      e: peer("hopped", { PeerRelay: "100.64.0.9:7777" }),
      f: peer("forever", { KeyExpiry: undefined }),
      g: "not a peer",
    },
  });
  const state = parseTailscaleState(json)!;
  const now = Date.parse("2026-12-15T12:00:00Z");

  it("tells a direct link from a relayed one, and says when it cannot know", () => {
    expect(state.peers.map((p) => [p.name, pathText(p.path)])).toEqual([
      ["direct", "Direct, 10.20.30.5:41641"],
      ["relayed", "Relayed through FRA"],
      ["asleep", "Offline"],
      ["quiet", "Idle, no traffic lately"],
      ["hopped", "Through a peer relay"],
      ["forever", "Relayed through FRA"],
    ]);
    expect(state.self?.name).toBe("this-mac");
    expect(state.self?.keyExpiry).toBeUndefined();
  });

  it("finds a saved machine by name, full name or the address its alias points to", () => {
    expect(findPeer(state, ["DIRECT"])?.name).toBe("direct");
    expect(findPeer(state, ["relayed.tail0000.ts.net"])?.name).toBe("relayed");
    expect(findPeer(state, ["build-mac", "100.64.0.6"])?.name).toBe("direct");
    expect(findPeer(state, ["elsewhere"])).toBeUndefined();
  });

  it("warns two weeks before a key expires", () => {
    const at = (days: number) => now + days * 86_400_000;
    expect([at(60), at(10), at(-1), undefined].map((e) => expiryLevel(e, now))).toEqual([
      "normal",
      "high",
      "critical",
      "normal",
    ]);
    expect(expiryWarning(at(10), now)).toBe("Key expires in 10d");
    expect(expiryWarning(at(-1), now)).toBe("Key expired");
    expect(expiryWarning(at(60), now)).toBeUndefined();
    expect(expiryText(state.peers[0].keyExpiry, now)).toBe("In 17 days, 1 Jan 2027");
    expect(expiryText(undefined, now)).toBe("Never");
  });

  it("reads nothing from a stopped Tailscale or broken output", () => {
    expect(parseTailscaleState(JSON.stringify({ BackendState: "Stopped" }))).toBeUndefined();
    expect(parseTailscaleState("not json")).toBeUndefined();
  });
});

describe("containers", () => {
  it("reads Docker's list and adds the running ones' figures", () => {
    const r = parseContainers(fixture("extras-containers-docker.txt"));
    if (!r.ok) throw new Error(r.reason);
    expect(r.value.engine).toBe("docker");
    const [web, db, worker, old] = r.value.list;
    expect(web).toMatchObject({ name: "web", image: "nginx:1.27", state: "running", cpu: 0.15, rxBytes: 1200 });
    expect(web.memoryBytes).toBeCloseTo(12.5 * 1024 ** 2);
    expect(db.txBytes).toBe(2.1e6);
    // Exit 1 failed; 137 is how `stop` ends one.
    expect([worker.exitCode, old.exitCode]).toEqual([1, undefined]);
    expect(containerCounts(r.value)).toEqual({ running: 2, failed: 1, stopped: 1 });
  });
  it("matches Podman's shorter IDs in its figures", () => {
    const r = parseContainers(fixture("extras-containers-podman.txt"));
    if (!r.ok) throw new Error(r.reason);
    expect(r.value.engine).toBe("podman");
    expect(r.value.list[0]).toMatchObject({ cpu: 1.02, memoryBytes: 20.1e6 });
  });
  it("says why there is nothing", () => {
    expect(parseContainers(fixture("extras-containers-down.txt"))).toEqual({
      ok: false,
      reason: "Docker is not running",
    });
    expect(parseContainers("@@extras containers Linux\n@@done\n")).toEqual({ ok: false, reason: NO_ENGINE });
    const denied =
      "@@extras containers Linux\n@@s ps-docker\npermission denied while trying to connect\n@@exit 1\n@@done\n";
    expect(parseContainers(denied)).toEqual({ ok: false, reason: "Your user cannot reach Docker" });
  });
  it("reads sizes in both kinds of units", () => {
    expect([sizeOf("0B"), sizeOf("1.5kB"), sizeOf("2GiB"), sizeOf("x")]).toEqual([0, 1500, 2 * 1024 ** 3, undefined]);
  });
  it("puts only a fixed verb and a hex ID into a command", () => {
    const id = "a".repeat(64);
    expect(containerScript("docker", "restart", id)).toContain(`limit docker restart ${id} 2>&1`);
    expect(() => containerScript("docker", "stop", "x; rm -rf ~")).toThrow();
    expect(() => containerScript("sh" as "docker", "stop", id)).toThrow();
    expect(containerResult("done\n@@exit 0\n")).toEqual({ ok: true, text: "done" });
    expect(containerResult("Error: no such container\n@@exit 1")).toEqual({
      ok: false,
      text: "Error: no such container",
    });
  });
});

describe("performance limits", () => {
  it("reads Low Power Mode and the absence of warnings on Apple Silicon", () => {
    const therm = [
      "Note: No thermal warning level has been recorded",
      "Note: No performance warning level has been recorded",
      "Note: No CPU power status has been recorded",
    ].join("\n");
    expect(macPerformance(" lowpowermode         1", therm)).toEqual({
      lowPower: true,
      thermalWarning: 0,
      performanceWarning: 0,
    });
  });
  it("reads an Intel Mac held back by heat", () => {
    const therm =
      "CPU_Scheduler_Limit \t= 100\nCPU_Available_CPUs \t= 8\nCPU_Speed_Limit \t= 70\nThermal Warning Level = 2";
    expect(macPerformance("", therm)).toEqual({ speedLimit: 70, thermalWarning: 2 });
  });
  it("reads Linux governors and heat throttling, and nothing from nothing", () => {
    expect(linuxPerformance("powersave\n", "balanced\n", "12\n")).toEqual({
      governor: "powersave",
      profile: "balanced",
      throttled: 12,
    });
    expect(linuxPerformance("", "", "")).toBeUndefined();
  });
});
