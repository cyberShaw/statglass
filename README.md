<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/hero-dark.svg">
    <img src=".github/readme/hero-light.svg" width="100%" alt="Statglass, a Raycast extension: live stats, history and alerts for this Mac and every machine you reach over SSH. Beside it, real CPU, GPU and memory cards from a Mac.">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/cyberShaw/statglass/actions/workflows/ci.yml"><img src="https://github.com/cyberShaw/statglass/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
  <img src="https://img.shields.io/badge/macOS-13%2B-15171C?logo=apple&logoColor=white" alt="macOS 13 or later">
  <a href="https://www.raycast.com/saiharsha_balasubramaniam/statglass-system-monitor"><img src="https://img.shields.io/badge/Raycast-Store-FF6363?logo=raycast&logoColor=white" alt="Statglass in the Raycast Store"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-0FB69D" alt="MIT license"></a>
</p>

<p align="center">
  <b>Is something wrong, and what is causing it?</b><br>
  Statglass answers in a couple of seconds, for the Mac in front of you and the machines you look after.
</p>

<p align="center">
  <a href=".github/readme/demo.mp4"><img src=".github/readme/demo.gif" width="100%" alt="Statglass in Raycast: a CPU alert, the Dashboard naming the busy process, and live CPU and GPU charts."></a><br>
  <sub><a href=".github/readme/demo.mp4">Watch the full 40-second demo</a></sub>
</p>

## Why Statglass

**Every machine in one place.** A headless Mac in a closet, a home server, a cloud box: if `ssh name` works, Statglass
can watch it. Nothing gets installed there. No account, no server of ours, no agent.

**The worst problem first.** The overview says what needs attention and which process is behind it, before you read a
single chart.

**Live now, history later.** Charts move every second while you look. A background check keeps a week of history and
alerts you when something stays wrong, not on every short spike.

**Deep on Macs.** GPU load, power in watts, clock speeds, sensors and disk health come from a small Swift helper. On
remote Macs it is optional, installed only when you ask, and removed the same way.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/rows-dark.svg">
    <img src=".github/readme/rows-light.svg" width="100%" alt="Six Statglass cards: an overview naming the worst problem first, network traffic, power and charger, ping to the router, the internet and saved machines, Bluetooth batteries, and failed services.">
  </picture>
</p>

## What's inside

| Command                | What it does                                                                                                                                                                  |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Dashboard**          | CPU, GPU, memory, disk, network, power and sensors with live charts. Optional rows for ping, ports, services, Docker and Podman containers, websites and Bluetooth batteries. |
| **Machines**           | Every machine's state at a glance. Adds machines from your `~/.ssh/config` and your Tailscale network.                                                                        |
| **Processes**          | Search and sort by CPU, memory, GPU or disk, here or on any machine. End one after a confirmation that names the machine.                                                     |
| **Check for Problems** | Runs every minute in the background: a week of history, and alerts for busy CPUs, full disks, heat, low batteries, unreachable machines and expiring certificates.            |
| **Widgets**            | Live Stats (four charts of one machine) and Machines, in Raycast.                                                                                                             |
| **World Clock**        | The time in the cities you pick.                                                                                                                                              |

## Install

<a href="https://www.raycast.com/saiharsha_balasubramaniam/statglass-system-monitor"><img src="https://www.raycast.com/saiharsha_balasubramaniam/statglass-system-monitor/install_button@2x.png" height="64" alt="Install Statglass from the Raycast Store"></a>

Or run it from source (you need Node.js 22 and Xcode for the Swift helper):

```bash
git clone https://github.com/cyberShaw/statglass.git
cd statglass
npm install
npm run dev
```

Then open Raycast and search for **Dashboard**.

**Tinycast 0.19 or earlier** runs Statglass too. Later versions drop Raycast extensions. Run `npm run build:tinycast` and add the `build-tinycast` folder in Tinycast's settings.
Widgets and the background check (history, traffic and alerts) are Raycast only.

## Add a machine

Statglass uses your Mac's own `ssh`, your `~/.ssh/config` and your keys. Any host that logs in without a prompt works:

```ssh-config
Host home-server
  HostName 192.0.2.10
  User me
```

Open **Machines**: hosts from your SSH config and Tailscale show up as suggestions. Add one, and every screen can show it.
Linux and macOS machines are read with their built-in commands. On a remote Mac, **Install Helper** adds GPU, power and
disk details.

## Privacy

No account and no analytics. Statglass contacts only what you point it at: your machines, the websites you add, and the
ping host (1.1.1.1 unless you change it) while the Ping row is open. The public IP lookup stays off until you pick a
service. It never asks for or stores a password or key.

## Compared with other extensions

Raycast has some good monitors already. Each does one job well, and Statglass brings those jobs together for
every machine you use:

- [System Monitor](https://www.raycast.com/hossammourad/raycast-system-monitor) gives a clear look at this Mac's
  current values, with a menu bar item and a widget.
- [Lemniscate](https://www.raycast.com/zhassulan_abdrakhmanov/lemniscate-system-monitor) charts CPU and memory live
  and lets you end busy processes.
- [Mac Performance Monitor](https://www.raycast.com/SARRAF/mac-performance-monitor) shows charts and history that its
  companion Mac app records.
- [GPU Fleet Monitor](https://www.raycast.com/kazzart/gpu-fleet-monitor) shows GPU and CPU use across your SSH hosts.

|                                      | System Monitor | Lemniscate | Mac Performance Monitor | GPU Fleet Monitor |   Statglass    |
| ------------------------------------ | :------------: | :--------: | :---------------------: | :---------------: | :------------: |
| Live stats for this Mac              |       ✓        |     ✓      |            ✓            |                   |       ✓        |
| Live charts                          |                |     ✓      |            ✓            |                   |       ✓        |
| GPU load and watts                   |                |            |            ✓            |     Load only     |       ✓        |
| History                              |                |            |            ✓            |                   |       ✓        |
| Alerts                               |                |            |                         |                   |       ✓        |
| End processes                        |                |     ✓      |            ✓            |                   |       ✓        |
| Remote machines over SSH             |                |            |                         |    GPU and CPU    | Linux and Mac  |
| Widgets                              |       ✓        |            |            ✓            |                   |       ✓        |
| Menu bar                             |       ✓        |            |                         |                   | 🔜 Coming soon |
| Works without installing another app |       ✓        |     ✓      |                         |         ✓         |       ✓        |

## Contributing

Bug reports, ideas and pull requests are welcome. Start with an [issue](https://github.com/cyberShaw/statglass/issues/new/choose),
and see [CONTRIBUTING.md](CONTRIBUTING.md) for the setup, the checks and the house rules.

## Support

Statglass is free and stays free. If it saved you an afternoon of SSHing into boxes one at a time, you can
[sponsor it on GitHub](https://github.com/sponsors/cyberShaw) or [buy me a coffee](https://buymeacoffee.com/cybershaw).

## Credits

Parts of the Swift helper are ported from [Stats](https://github.com/exelban/stats). The power fallback on macOS 27
follows [mactop](https://github.com/metaspartan/mactop). The charts use outlines of
[Space Grotesk](https://github.com/floriankarsten/space-grotesk). Details in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## License

[MIT](LICENSE)
