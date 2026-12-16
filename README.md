# Statglass

Live stats for this Mac and the machines you look after over SSH, with charts, history and alerts.

## Commands

- **Dashboard**: CPU, GPU, memory, disk, network, power and sensors, each with a live chart. Optional rows add
  Bluetooth batteries, ping, ports, services, containers (Docker or Podman) and websites. The overview names the worst
  problem first.
- **Machines**: every machine's state at once. Add machines from your SSH settings or your Tailscale network.
- **Processes**: search and sort by CPU, memory, GPU or disk use, and end a process after confirming.
- **World Clock**: the time in the cities you pick.
- **Check for Problems**: runs every minute in the background once you run it, keeps the history and notifies you when
  something stays wrong. You can turn it off from History in the Dashboard.
- **Widgets**: Live Stats (four charts of one machine) and Machines.

## Remote machines

Statglass connects with your Mac's own `ssh`, using your `~/.ssh/config` and keys. It never asks for or stores a
password or key. A machine must accept key login without a prompt (it runs in batch mode). There is nothing to install
on the other side: Linux and macOS machines are read with their built-in commands.

On a remote Mac, you can install a small helper from the Dashboard, Machines or Processes to add GPU, power and disk details. It is installed
only when you ask, and removed the same way.

## How it differs from System Monitor

System Monitor shows this Mac's current values. Statglass adds live charts, GPU load, power and clock speeds, a history,
alerts on values that stay high, process control, and remote Linux and Mac machines over plain SSH, with no account,
server or agent.

## Privacy

Statglass has no account and sends no analytics. It contacts only what you point it at: your machines, the sites you
add, and the ping host while the Ping row is open (1.1.1.1 by default, changeable in settings). The public IP lookup is
off until you pick a service (Cloudflare or ipify).

## Credits

Parts of the Swift helper are ported from [Stats](https://github.com/exelban/stats) (MIT). See
`THIRD_PARTY_NOTICES.md`.
