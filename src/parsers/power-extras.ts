// The charger a machine is on, and what uses the most energy there. Pure.
import { type Reading, REASON, missing, ok } from "../core/snapshot";
import { splitExtra } from "../remote/extras.sh";

export type Charger = {
  /** Watts the charger offers. */
  watts?: number;
  volts?: number;
  amps?: number;
  name?: string;
  wireless?: boolean;
  /** "USB-C port 1" or "MagSafe 3". */
  port?: string;
  /** What the machine draws from it right now. */
  drawWatts?: number;
};

/** macOS's "energy impact": a score without a unit, the same one Activity Monitor shows. */
export type EnergyUser = { pid: number; name: string; impact: number };

export type PowerExtras = {
  /** Undefined when nothing is plugged in, or the machine cannot tell. */
  charger?: Charger;
  users?: EnergyUser[];
  /** Why there is no list of users. */
  usersMissing?: string;
};

const LINUX_USERS = "Not measured on Linux";

const prop = (body: string, key: string) => new RegExp(`^\\s*"${key}"\\s*=\\s*(.+)$`, "m").exec(body)?.[1]?.trim();
const field = (dict: string | undefined, key: string) => {
  const raw = dict && new RegExp(`"${key}"\\s*=\\s*("[^"]*"|[^,}]+)`).exec(dict)?.[1];
  return raw?.replace(/^"|"$/g, "");
};
const positive = (raw: string | undefined) => {
  const n = Number(raw);
  return raw && Number.isFinite(n) && n > 0 ? n : undefined;
};

/** "Port-USB-C@1/Power In/USB-PD" becomes "USB-C port 1". */
export function portName(description: string): string | undefined {
  const m = /^Port-(.+?)@(\d+)\//.exec(description);
  if (!m) return undefined;
  return /^USB-C$/i.test(m[1]) ? `USB-C port ${m[2]}` : m[1];
}

function macCharger(battery: string, ports: string): Charger | undefined {
  if (prop(battery, "ExternalConnected") !== "Yes") return undefined;
  const adapter = prop(battery, "AdapterDetails");
  const telemetry = prop(battery, "PowerTelemetryData");
  let description: string | undefined;
  let port: string | undefined;
  for (const line of ports.split("\n")) {
    const d = /"Description"\s*=\s*"([^"]*)"/.exec(line)?.[1];
    if (d) description = d;
    if (/"WinningPowerSourceOption"/.test(line) && description && !port) port = portName(description);
  }
  const mw = positive(field(telemetry, "SystemPowerIn"));
  const mv = positive(field(adapter, "AdapterVoltage"));
  const ma = positive(field(adapter, "Current"));
  const name = field(adapter, "Name") ?? field(adapter, "Description");
  return {
    watts: positive(field(adapter, "Watts")),
    volts: mv && mv / 1000,
    amps: ma && ma / 1000,
    ...(name && !/^pd charger$/i.test(name) ? { name } : {}),
    wireless: field(adapter, "IsWireless") === "Yes" || undefined,
    port,
    drawWatts: mw && mw / 1000,
  };
}

/** The second round of `top`: the first has nothing to compare with. */
function topUsers(text: string): EnergyUser[] {
  const rounds = text.split(/^PID\s+COMMAND\s+POWER\s*$/m);
  if (rounds.length < 2) return [];
  return rounds[rounds.length - 1]
    .split("\n")
    .flatMap((line) => {
      const m = /^\s*(\d+)\s+(.*?)\s+([\d.]+)\s*$/.exec(line);
      if (!m) return [];
      const impact = Number(m[3]);
      // `top` measures itself while it runs, which nobody asked about.
      return m[2] === "top" || !(impact > 0) ? [] : [{ pid: Number(m[1]), name: m[2], impact }];
    })
    .sort((a, b) => b.impact - a.impact);
}

/** `/sys/class/power_supply`: only whether a mains or USB supply is online. Linux offers nothing per process. */
function linuxCharger(text: string): Charger | undefined {
  const supplies = text.split(/^@@supply /m).slice(1);
  for (const s of supplies) {
    const v = (key: string) => new RegExp(`^POWER_SUPPLY_${key}=(.*)$`, "m").exec(s)?.[1]?.trim();
    const type = v("TYPE");
    if (type && type !== "Battery" && v("ONLINE") === "1") {
      const uw = positive(v("POWER_NOW"));
      const uv = positive(v("VOLTAGE_NOW"));
      const ua = positive(v("CURRENT_NOW"));
      return {
        volts: uv && uv / 1e6,
        amps: ua && ua / 1e6,
        watts: uw ? uw / 1e6 : uv && ua ? (uv * ua) / 1e12 : undefined,
        name: v("MODEL_NAME") || undefined,
      };
    }
  }
  return undefined;
}

export function parsePowerExtras(stdout: string): Reading<PowerExtras> {
  const out = splitExtra(stdout, "power");
  if (!out?.complete) return missing(REASON.unreadable);
  const s = (name: string) => out.sections.get(name) ?? "";
  if (out.system === "Darwin") {
    const users = topUsers(s("top"));
    return ok({
      charger: macCharger(s("battery"), s("ports")),
      users,
      ...(users.length ? {} : { usersMissing: REASON.unreadable }),
    });
  }
  return ok({ charger: linuxCharger(s("supply")), usersMissing: LINUX_USERS });
}
