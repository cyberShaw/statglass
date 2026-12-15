// Short scripts for readings that change slowly or matter only while one pane is open: the network a machine is on, its
// charger, its open ports and its services. The same fixed text runs on this Mac (`/bin/sh -s`) and over SSH, so both go
// through one parser. Nothing the user typed is ever put into them. Pure.

export type ExtraKind = "network" | "power" | "ports" | "services";

/** Asks CoreWLAN for the signal without the network's name, which would need Location access. About 50 ms. */
const WIFI_JS =
  'ObjC.import("CoreWLAN");var i=$.CWWiFiClient.sharedWiFiClient.interface;var o={};' +
  "if(!i.isNil()){var c=i.wlanChannel;o={iface:i.interfaceName.js,on:i.powerOn,rssi:Number(i.rssiValue)," +
  "noise:Number(i.noiseMeasurement),rate:Number(i.transmitRate),mode:Number(i.activePHYMode)};" +
  "if(!c.isNil()){o.channel=Number(c.channelNumber);o.band=Number(c.channelBand);o.width=Number(c.channelWidth)}}" +
  "JSON.stringify(o)";

const NETWORK = {
  mac: `iface=$(route -n get default 2>/dev/null | awk '/interface:/{print $2}')
section route; route -n get default 2>/dev/null
section addr; [ -n "$iface" ] && ifconfig "$iface" 2>/dev/null
# Only the first part: the rest repeats the same servers for each network.
section dns; scutil --dns 2>/dev/null | sed '/^DNS configuration (for scoped/,$d'
section wifi; osascript -l JavaScript -e '${WIFI_JS}' 2>/dev/null`,
  linux: `section route; ip route show default 2>/dev/null
section addr; ip -o addr show 2>/dev/null
section dns; grep -E '^nameserver' /etc/resolv.conf 2>/dev/null
# systemd-resolved hides the real servers behind its own address.
if grep -q '^nameserver 127\\.0\\.0\\.53' /etc/resolv.conf 2>/dev/null; then section resolved; resolvectl dns 2>/dev/null; fi
section wifi; cat /proc/net/wireless 2>/dev/null
section iw
for d in /sys/class/net/*/wireless; do
  [ -d "$d" ] || continue
  n=$(basename "$(dirname "$d")")
  command -v iw >/dev/null 2>&1 && iw dev "$n" link 2>/dev/null
done`,
};

const POWER = {
  // `top` needs two rounds to measure, so this takes about 1.5 s. Its own row is left out by the parser.
  mac: `section battery
ioreg -r -d 1 -w 0 -c AppleSmartBattery | grep -E '"(ExternalConnected|IsCharging|FullyCharged|AdapterDetails|PowerTelemetryData)"'
section ports
ioreg -r -d 1 -w 0 -c IOPortFeaturePowerSource | grep -E '"(Description|WinningPowerSourceOption)"'
section top
top -o power -l 2 -n 9 -stats pid,command,power 2>/dev/null`,
  linux: `section supply
for d in /sys/class/power_supply/*; do
  [ -r "$d/uevent" ] || continue
  printf '@@supply %s\\n' "$(basename "$d")"
  cat "$d/uevent" 2>/dev/null
done`,
};

const PORTS = {
  // Unlike lsof, netstat names the owner of every port, whoever runs it.
  // Over SSH some Macs show netstat no sockets at all (seen on macOS 27.2). lsof then lists the user's own.
  mac: `tcp=$(netstat -anv -p tcp 2>/dev/null | grep LISTEN)
section tcp; printf '%s\\n' "$tcp"
section udp; netstat -anv -p udp 2>/dev/null
if [ -z "$tcp" ]; then section lsof; lsof -nP -FpcPn -iTCP -sTCP:LISTEN -iUDP 2>/dev/null; fi
# The system's own programs, by where they live or by a system user, so they are never offered for ending.
section system
ps -axo pid=,uid=,comm= 2>/dev/null | awk '$2 < 500 || $3 ~ /^\\/(System|usr\\/libexec|usr\\/sbin|sbin|Library\\/Apple)\\// {print $1}' | tr '\\n' ' '`,
  // Without root, ss leaves out the owners of other users' ports.
  linux: `section uid; id -u
if command -v ss >/dev/null 2>&1; then section ss; ss -tulnp 2>/dev/null
else section netstat; netstat -tulnp 2>/dev/null || netstat -tuln 2>/dev/null; fi
section system
ps -eo pid=,uid= 2>/dev/null | awk '$2 < 1000 {print $1}' | tr '\\n' ' '`,
};

const SERVICES = {
  // The services of the user who runs it. Those of the system need root.
  mac: `section launchctl; launchctl list 2>/dev/null`,
  linux: `if command -v systemctl >/dev/null 2>&1; then
section systemd; systemctl list-units --type=service --all --no-pager --plain --no-legend 2>/dev/null
fi`,
};

const PARTS: Record<ExtraKind, { mac: string; linux: string }> = {
  network: NETWORK,
  power: POWER,
  ports: PORTS,
  services: SERVICES,
};

/** Every section starts with a line of its own, and `@@done` says the script got to the end. */
export function extraScript(kind: ExtraKind): string {
  const { mac, linux } = PARTS[kind];
  return `LC_ALL=C
export LC_ALL
PATH=/usr/sbin:/usr/bin:/sbin:/bin:/usr/local/bin:$PATH
section() { printf '\\n@@s %s\\n' "$1"; }
sys=$(uname -s)
printf '@@extras ${kind} %s\\n' "$sys"
if [ "$sys" = Darwin ]; then
${mac}
else
${linux}
fi
printf '\\n@@done\\n'
`;
}

export type ExtraOutput = { system: string; sections: Map<string, string>; complete: boolean };

/** Undefined when the output is not from one of these scripts at all. */
export function splitExtra(stdout: string, kind: ExtraKind): ExtraOutput | undefined {
  const lines = stdout.split("\n");
  const start = lines.findIndex((l) => l.startsWith(`@@extras ${kind} `));
  if (start < 0) return undefined;
  const system = lines[start].slice(`@@extras ${kind} `.length).trim();
  const sections = new Map<string, string>();
  let name: string | undefined;
  let body: string[] = [];
  let complete = false;
  const close = () => {
    if (name !== undefined) sections.set(name, body.join("\n").trim());
  };
  for (const line of lines.slice(start + 1)) {
    if (line === "@@done") {
      complete = true;
      break;
    }
    const m = /^@@s (\S+)$/.exec(line);
    if (m) {
      close();
      name = m[1];
      body = [];
    } else if (name !== undefined) body.push(line);
  }
  close();
  return { system, sections, complete };
}
