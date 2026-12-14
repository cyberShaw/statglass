// Runs the pure code under JavaScriptCore, the engine Tinycast uses. Bundled and started by scripts/jsc-smoke.mjs, which
// puts the fixtures in place of the imports below. Dev only.
import debian from "../fixtures/linux-debian.txt";
import alpine from "../fixtures/linux-alpine.txt";
import laptop from "../fixtures/linux-handmade-laptop.txt";
import workstation from "../fixtures/linux-handmade-workstation.txt";
import discharging from "../fixtures/macos-handmade-discharging.txt";
import m5 from "../fixtures/macos-m5-real.txt";
import { cpuCard } from "../../src/charts/cpu";
import { chartTheme } from "../../src/charts/theme";
import { aheadText, clockTime, findPlaces, parseCities } from "../../src/core/clocks";
import { parseBluetooth } from "../../src/parsers/bluetooth";
import { parsePing } from "../../src/core/pings";
import { countryName, parseAnswer } from "../../src/core/public-ip";
import { derive } from "../../src/core/derive";
import { type Frame, readFrames } from "../../src/core/frames";
import type { Sample, Snapshot } from "../../src/core/snapshot";
import { parseLinux } from "../../src/parsers/linux";
import { parseMacos } from "../../src/parsers/macos";
import { collectScript } from "../../src/remote/collect.sh";
import { endScript } from "../../src/remote/end.sh";
import { installScript } from "../../src/remote/helper.sh";
import { parseMachines } from "../../src/remote/target";
import { linuxScript } from "../../src/remote/linux.sh";
import { macosScript } from "../../src/remote/macos.sh";
import { explainSshError } from "../../src/remote/errors";
import { parseSshConfig } from "../../src/remote/ssh-config";
import { parseTailscaleStatus } from "../../src/remote/tailscale";
import { mergeDiscovered, sshArgs } from "../../src/remote/target";

declare const print: (s: string) => void;
let count = 0;
let failed = 0;
function check(name: string, pass: boolean) {
  count++;
  if (!pass) {
    failed++;
    print(`FAIL ${name}`);
  }
}

function play<F>(text: string, parse: (f: Frame, facts?: F) => { sample: Sample; facts: F }): Snapshot | undefined {
  let facts: F | undefined;
  let previous: Sample | undefined;
  let last: Snapshot | undefined;
  for (const frame of readFrames(text)) {
    const r = parse(frame, facts);
    facts = r.facts;
    last = derive(previous, r.sample, 1);
    previous = r.sample;
  }
  return last;
}

for (const [name, text] of Object.entries({ debian, alpine, laptop, workstation })) {
  const s = play(text, parseLinux);
  for (const key of ["host", "cpu", "memory", "volumes", "net", "processes"] as const)
    check(`${name} ${key}`, !!s?.[key].ok);
}
for (const [name, text] of Object.entries({ m5, discharging })) {
  const s = play(text, parseMacos);
  check(`${name} battery`, !!s?.battery.ok);
  check(`${name} host`, !!s?.host.ok);
}
const battery = play(discharging, parseMacos)?.battery;
check("negative 64-bit current", !!battery?.ok && (battery.value.watts ?? 0) < 0);

const cpu = play(workstation, parseLinux)?.cpu;
if (cpu?.ok) {
  const history = Array.from({ length: 60 }, (_, i) => ({ at: i * 1000, value: 50 + 40 * Math.sin(i / 5) }));
  for (const appearance of ["light", "dark"] as const) {
    const md = cpuCard(chartTheme(appearance), { cpu: cpu.value, history, lagMs: 1200, level: "normal" }).image(60_000);
    check(
      `card ${appearance}`,
      md.startsWith("![CPU ") && md.includes("](data:image/svg+xml;base64,") && !md.includes("NaN"),
    );
  }
} else check("workstation cpu for the card", false);

check(
  "scripts",
  linuxScript({ ticks: 2, intervalSec: 1 }).includes("@@end") &&
    macosScript({ ticks: 2, intervalSec: 1 }).includes("@@end"),
);
check("collect script", collectScript({ allProcesses: true }).includes("@@system"));
check("end script", !!endScript({ pid: 42, name: "caf\u00e9" }, false)?.includes("\\303\\251"));
check("install script", installScript("AAAA", "0".repeat(64)).includes("sampleOnce"));
check("saved machines", parseMachines('[{"id":"a","host":"box"}]').length === 1);
const hosts = parseSshConfig("Host *\n User a\nHost box\n HostName 100.64.0.2", () => []);
check("ssh config", hosts.length === 1 && hosts[0].user === "a");
check("discovery", mergeDiscovered(hosts, parseTailscaleStatus("{}"))[0]?.host === "box");
check("ssh args", sshArgs({ id: "x", name: "x", host: "box" }, ["/bin/sh", "-s"]).includes("--"));
check("ssh errors", explainSshError("Connection refused", 255).kind === "refused");
const noon = Date.UTC(2026, 11, 15, 12, 0);
const tokyo = clockTime("Asia/Tokyo", "Asia/Kolkata", noon, "12");
check("world clock time", tokyo.time === "9:00 PM" && tokyo.weekday === "Tuesday" && tokyo.hour === 21);
check("world clock difference", aheadText(tokyo.ahead) === "3h 30m ahead");
check("world clock summer time", clockTime("Europe/London", "UTC", Date.UTC(2026, 6, 1), "24").time === "01:00");
check("world clock search", findPlaces("sao")[0]?.name === "São Paulo" && findPlaces("").length === 11);
check("world clock saved", parseCities('[{"name":"A","zone":"No/Zone"},{"name":"B","zone":"UTC"}]').length === 1);
check("ping line", parsePing("64 bytes from 1.1.1.1: icmp_seq=0 ttl=59 time=13.027 ms") === 13.027);
check(
  "public address",
  parseAnswer("ip=203.0.113.9\nloc=IN\n", 4).ip === "203.0.113.9" && countryName("IN") === "India",
);
check("bluetooth", parseBluetooth('{"SPBluetoothDataType":[{}]}', "", "")?.devices.length === 0);
print(failed ? `FAILED ${failed} of ${count}` : `OK ${count} checks`);
