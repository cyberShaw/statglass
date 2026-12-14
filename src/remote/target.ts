// A remote machine, and the arguments that reach it. Pure.
import type { SshHost } from "./ssh-config";
import type { TailscalePeer } from "./tailscale";

export type Target = { id: string; name: string; host: string; user?: string; port?: number };

const NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,252}$/;
const IPV6 = /^[0-9A-Fa-f:.]*:[0-9A-Fa-f:.]*(%[A-Za-z0-9]+)?$/;
const USER = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,63}$/;

/** ssh wants IPv6 without the brackets people paste from a URL. */
const bareHost = (host: string) => /^\[(.+)\]$/.exec(host)?.[1] ?? host;

/** A plain message for the form, or undefined when the machine can be used. Only known-safe characters are allowed. */
export function validateTarget(t: Target): string | undefined {
  const host = bareHost(t.host);
  if (!host) return "Enter a host name or address.";
  if (host.includes("@")) return "Put the username in its own field, not in the host.";
  if (!NAME.test(host) && !IPV6.test(host))
    return "Use a host name, SSH alias or IP address, without spaces or symbols.";
  if (t.user !== undefined && !USER.test(t.user)) return "Use only letters, numbers, dots, dashes and underscores.";
  if (t.port !== undefined && !(Number.isInteger(t.port) && t.port >= 1 && t.port <= 65535))
    return "Enter a port from 1 to 65535.";
  return undefined;
}

/** Arguments for /usr/bin/ssh, spawned without a shell. Host keys are always checked; nothing here may turn that off. */
export function sshArgs(t: Target, remoteCommand: string[]): string[] {
  const problem = validateTarget(t);
  if (problem) throw new Error(problem);
  return [
    "-T",
    ...["BatchMode=yes", "ConnectTimeout=8", "ServerAliveInterval=5", "ServerAliveCountMax=2"].flatMap((o) => [
      "-o",
      o,
    ]),
    ...(t.user ? ["-l", t.user] : []),
    ...(t.port ? ["-p", String(t.port)] : []),
    "--",
    bareHost(t.host),
    ...remoteCommand,
  ];
}

/** Machines to suggest. One found both ways appears once, as its SSH alias, which carries the user's own settings. */
export function mergeDiscovered(ssh: SshHost[], peers: TailscalePeer[]): Target[] {
  const known = new Set(ssh.flatMap((h) => [h.alias, h.hostName ?? ""]).map((n) => n.toLowerCase()));
  return [
    // No user or port: ssh reads them from the config, including Match rules we do not follow.
    ...ssh.map((h): Target => ({ id: `ssh:${h.alias}`, name: h.alias, host: h.alias })),
    ...peers
      .filter((p) => ![p.name, p.dnsName, p.ip].some((n) => n && known.has(n.toLowerCase())))
      .map((p): Target => ({
        id: `tailscale:${p.dnsName ?? p.name}`,
        name: p.name,
        host: p.dnsName ?? p.ip ?? p.name,
      })),
  ].filter((t) => !validateTarget(t));
}
