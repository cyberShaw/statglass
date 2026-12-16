# Statglass

Statglass shows live stats for this Mac and the other machines you look after over SSH, with charts, history and alerts.

<!-- screenshot: media/dashboard.png -->

## What you get

- **Dashboard:** CPU, GPU, memory, disk, network, power and sensors, with live charts. Optional rows show Bluetooth batteries, ping, ports, services, Docker or Podman containers, and websites. The overview puts the worst problem first.
- **Machines:** See each machine's state. Add machines from your SSH settings or Tailscale network.
- **Processes:** Search and sort by CPU, memory, GPU or disk use. End a process after confirming.
- **World Clock:** See the time in the cities you choose.
- **Check for Problems:** Run it once to start a check every minute. It records history and sends alerts when a problem persists. Turn it off from History in the Dashboard.
- **Widgets:** Live Stats shows four charts for one machine. Machines shows the last state seen by the background check.

Tinycast also runs Statglass, except widgets and the background check, so history, traffic and alerts are unavailable there.

## Remote machines

Statglass uses this Mac's `ssh`, `~/.ssh/config` and keys. SSH key login must work without a prompt. Statglass runs SSH in batch mode and never asks for or stores a password or key. It can suggest machines from SSH settings and your Tailscale network.

There is no agent to install on Linux or macOS machines. On a remote Mac, you can optionally install a small helper from Dashboard, Machines or Processes for GPU, power and disk details. Statglass installs it only when you ask and removes it the same way.

## Settings worth knowing

- **Chart Motion** defaults to Balanced. Choose Smooth or Off. Smooth redraws twice as often and uses more CPU. On battery, Smooth switches to Balanced.
- **Temperature Unit** defaults to Celsius. Fahrenheit is available.
- **Ping** checks `1.1.1.1` once a second while the Ping row is open. You can choose another domain or IPv4 address.
- **Public IP Address** is off by default. You can opt in to Cloudflare or ipify. The lookup runs at most every 15 minutes while the Network row is open.
- **Alerts** are all on by default, once the background check runs. CPU, temperature, memory and disk limits can be changed in settings.

## How it differs from System Monitor

System Monitor shows this Mac's current values. Statglass adds live charts, GPU load, power and clock speeds, history, alerts for sustained problems, process control, and remote Linux and Mac machines over SSH. It needs no account, server or agent.

## Privacy

Statglass has no account and sends no analytics. It contacts the machines and websites you add, plus the ping address while the Ping row is open. Public IP lookup stays off until you choose Cloudflare or ipify. The selected service sees this Mac's address, as it would when you visit its website.

## Credits

Parts of the Swift helper are ported from [Stats](https://github.com/exelban/stats) (MIT). The CPU and memory power fallback on macOS 27 follows [mactop](https://github.com/metaspartan/mactop) (MIT). Chart numerals and titles use outlines from [Space Grotesk](https://github.com/floriankarsten/space-grotesk), licensed under SIL OFL 1.1. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## License

[MIT](LICENSE)
