# Feature Ideas for Statglass

**Decided by the user on 2026-12-15:** build these five next, before the launcher check of Phase 5. They were built the same day
as Phase 6, and are not yet checked in a launcher. Every other idea here is undecided.

| Idea | State |
|---|---|
| Wi-Fi signal, local IP & DNS | Built in Phase 6 (Network pane), unchecked |
| Battery power hogs & charger | Built in Phase 6 (Power pane), unchecked |
| Listening ports & owners | Built in Phase 6 (Ports row), unchecked |
| Systemd & launchd services | Built in Phase 6 (Services row), unchecked |
| Tailscale path & key expiry | Built in Phase 6 (System pane and Machines), unchecked |
| Everything else in the tables below, including container stats (ranked first) and the three follow-ups at the end | Undecided |


This research identifies high-value monitoring and diagnostic features for Mac users watching this Mac alongside remote
Linux and Mac machines, without root access, cloud accounts, or remote agents. The top three recommendations are live
Docker and Podman container stats with container actions, Wi-Fi link and local network details, and battery power-hog
ranking with charger and USB-C port diagnostics. Each uses non-privileged local commands, existing SSH streams, or
existing Swift helper capabilities, and respects Tinycast's lack of widgets, AI tools, and child-process cleanup.

## Ranked Ideas

| Idea | User problem | Who has it (cited) | Raycast | Tinycast | Remote Linux | Remote Mac | Effort (S, M, L) | Recommendation (Build, Later, Skip) |
|---|---|---|---|---|---|---|---|---|
| Container stats & control | Container list lacks CPU/RAM/net, logs, and restart | [Beszel][bz], [ServerCat][sc], [Glances][gl], [Netdata][nd] | Yes | Yes | Yes | Yes | M | Build, undecided |
| Wi-Fi signal, local IP & DNS | Network omits local IP, gateway, DNS, rate, and RSSI | [Stats][st-net], [iStat][is], [Beszel][bz-w], [Glances][gl-w] | Yes | Yes | Yes | Yes | S | **Chosen** |
| Battery power hogs & charger | Power omits draining apps, adapter watts, hold reason | [Stats][st-bat], [Stats #3805][s3805], [iStat][is] | Yes | Yes | Partial | Yes | S | **Chosen** |
| Listening ports & owners | Cannot spot port conflicts or exposed TCP/UDP binds | [Glances][gl-p], [Netdata][nd], [Port Mgr][pm] | Yes | Yes | Yes | Yes | S | **Chosen** |
| Systemd & launchd services | Crashed services hide when host CPU and RAM look fine | [Netdata][nd], [Beszel][bz-sd], [Launchd][lm] | Yes | Yes | Yes | Yes | M | **Chosen** |
| Tailscale path & key expiry | Cannot see DERP relays vs direct links or key expiry | [Tailscale CLI][ts-cli], [Tailscale ext][ts-ext] | Yes | Yes | Yes | Yes | S | **Chosen** |
| Low Power & thermal throttle | Machines lag below peak CPU when throttled or low-power | [Stats][st-th], [Power Mgmt][pw-ext] | Yes | Yes | Yes | Yes | S | Later |
| Daily & monthly net totals | Metered links and VPS caps need cumulative RX/TX bytes | [Stats][st-nt], [Stats #3450][s3450], [iStat][is] | Yes | Yes | Yes | Yes | S | Later |
| HTTP & TLS cert checks | Firewalls drop ICMP ping, or HTTPS certs quietly expire | [Stats #3791][s3791], [Beszel][bz-c], [Netdata][nd] | Yes | Partial | Yes | Yes | S | Later |
| Linux RAID, ZFS & eMMC | Disk health skips Linux mdraid, ZFS pools, and eMMC | [Beszel][bz-rd], [Glances][gl-r], [Netdata][nd] | Yes | Yes | Yes | No | M | Later |
| Raycast AI fleet query tool | Users want to ask Raycast AI which machine has issues | [SysMon][sm-ai], [Beszel ext][bz-ext], [Glances][gl] | Yes | No | Yes | Yes | S | Later |
| App-grouped & tree processes | Multi-worker apps clutter top CPU and memory lists | [Stats][st-ram], [btop][bt] | Yes | Yes | Yes | Yes | M | Later |
| Error logs (`journalctl`/`log`) | Triaging alerts still requires SSH for recent errors | [Netdata][nd], [Beszel][bz-sd] | Yes | Yes | Partial | Yes | M | Later |
| Voltages, amps & mean temp | Power users want rail volts/amps and one mean temp | [Stats][st-s], [Stats #1558][s1558], [iStat][is] | Yes | Yes | Partial | Yes | M | Skip |
| Pending OS package updates | Checking stale `apt`/`dnf` packages without SSH | [Beszel][bz-pk] | Yes | Yes | Yes | Partial | M | Skip |
| Active bandwidth speedtest | Measuring ISP throughput via `networkQuality` | [Speedtest][sp-ext], [Net Speed][ns-ext] | Yes | Yes | No | Yes | S | Skip |

## Details for Build and Later Ideas

1. **Container stats & control (Build, M)**
   - **Data source:** One-shot `docker stats --no-stream --format json` (or `podman stats --no-stream --format json`)
     every 10 ticks, plus user-triggered `docker logs --tail 100` and `docker restart`/`stop`/`start` ([Docker][dk-st]).
   - **Permissions & cost:** Needs no prompt, root, or Swift helper when the user can access the socket. Polling adds
     hundreds of milliseconds every 10th tick; `/usr/local/bin/docker` exists on this Mac (daemon not started here).
   - **Risk:** A wedged Docker daemon hangs CLI calls, so every invocation must use `--no-stream` and `timeout 3`.

2. **Wi-Fi signal, local IP & DNS (Build, S)**
   - **Data source:** Mac stock `/usr/sbin/scutil --dns` (5 ms on this Mac, returned DNS servers), `/sbin/route -n get
     default` (2 ms, returned interface and gateway), and `/usr/bin/osascript -l JavaScript` querying `CoreWLAN`
     `CWWiFiClient` (53 ms, returned RSSI, noise, rate, and channel); Linux `ip -j addr`, `ip route`, `/proc/net/wireless`.
   - **Permissions & cost:** No prompt or root for signal/rate/DNS; `ssid()`/`bssid()` require Location Services so skip
     them. Avoid `/usr/sbin/system_profiler SPAirPortDataType -json` (8,655 ms on this Mac); run lazily on Network pane.
   - **Risk:** `osascript` JXA could be replaced later by `CoreWLAN` in the Swift helper (`<5 ms`) if needed.

3. **Battery power hogs & charger (Build, S)**
   - **Data source:** Mac `/usr/sbin/ioreg -r -d 1 -w 0 -c AppleSmartBattery` (12 ms, returned `AdapterDetails` and
     `ChargerData`), `ioreg -r -d 1 -w 0 -c IOPortFeaturePowerSource` (15 ms, returned port mV/mW), and `/usr/bin/top -o
     power -l 2 -n 8 -stats pid,command,power` (1,496 ms, returned live `POWER` values); Linux `/sys/class/power_supply`.
   - **Permissions & cost:** Needs no prompt, root, or Swift helper. `top -l 2` costs ~1.5 s so run it only while the
     Power pane is open; `ioreg` takes 12–15 ms.
   - **Risk:** USB-C port keys vary across Apple Silicon generations, and Linux has no stock unprivileged process watt rank.

4. **Listening ports & owners (Build, S)**
   - **Data source:** Mac `/usr/sbin/netstat -anv -p tcp` (5 ms on this Mac, returned 26 `LISTEN` sockets with
     `process:pid` across all users) and `-p udp` (4 ms), faster and broader than `lsof -iTCP -sTCP:LISTEN -n -P -F pcn`
     (63 ms, 11 own-UID PIDs only); Linux `ss -tulnp` or `/proc/net/tcp{,6}`.
   - **Permissions & cost:** No prompt, root, or Swift helper; reads finish in ~5 ms locally when a Ports view is open.
   - **Risk:** Unprivileged `ss -p` on Linux hides PIDs owned by other users, so display ports with optional owner info.

5. **Systemd & launchd services (Build, M)**
   - **Data source:** Linux `systemctl list-units --type=service --all --no-pager --plain` (verified in [systemd][sd]);
     Mac `/bin/launchctl list` (5 ms on this Mac, returned 572 lines of user services with PID and last exit status).
   - **Permissions & cost:** No prompt, root, or Swift helper; run every 10th tick or on-demand for low overhead.
   - **Risk:** Non-systemd Linux hosts (e.g., Alpine OpenRC) lack `systemctl` (`UNVERIFIED` live Linux output here).

6. **Tailscale path & key expiry (Build, S)**
   - **Data source:** Local `tailscale status --json` (29 ms via `/Applications/Tailscale.app/Contents/MacOS/Tailscale`
     on this Mac), already used by `src/remote/tailscale.ts`, reading `Peer[*].CurAddr`, `Relay`, and `KeyExpiry`
     ([CLI][ts-cli]).
   - **Permissions & cost:** No prompt, root, or Swift helper; piggypacks on existing discovery calls at ~30 ms.
   - **Risk:** Tailscale docs warn `--json` fields can change across client versions, so parse fields defensively.

7. **Low Power & thermal throttle (Later, S)**
   - **Data source:** Mac `/usr/bin/pmset -g` (8 ms on this Mac, gave `lowpowermode`) and `/usr/bin/pmset -g therm` (7 ms,
     reported no active thermal warnings on idle Apple Silicon); Linux `cpufreq/scaling_governor` and `thermal_throttle`.
   - **Permissions & cost:** No prompt, root, or Swift helper; ~15 ms total and safe to read every 10th tick.
   - **Risk:** `pmset -g therm` prints Intel-style limits clearly, while Apple Silicon exposes detail only during throttling.

8. **Daily & monthly net totals (Later, S)**
   - **Data source:** Reuses existing `netstat -ibn` (Mac) and `/proc/net/dev` (Linux) byte counters already parsed each
     tick, accumulated into Statglass's local CSV/JSON store (`src/store/`).
   - **Permissions & cost:** No prompt, root, helper, or extra subprocess; zero collection cost.
   - **Risk:** Interface counters reset on reboot or sleep, and traffic while Statglass is closed is missed.

9. **HTTP & TLS cert checks (Later, S)**
   - **Data source:** JS `fetch(url, { method: "HEAD", signal: AbortSignal.timeout(5000) })` for status/latency, and Node
     `tls.connect()` (`getPeerCertificate().valid_to`) for TLS expiry ([Beszel][bz-c]).
   - **Permissions & cost:** No prompt, root, or helper; off by default for privacy, low cost on explicit URLs.
   - **Risk:** Tinycast's JavaScriptCore runtime (`scripts/jsc-smoke.mjs:34-43`) lacks Node `tls`, so cert checks are
     `UNVERIFIED` in Tinycast and may need to be Raycast-only or use `/usr/bin/openssl`.

10. **Linux RAID, ZFS & eMMC health (Later, M)**
    - **Data source:** Linux `/proc/mdstat` & `/sys/block/md*/md/array_state`, `/sys/class/block/mmcblk*/device/life_time`,
      and `/proc/spl/kstat/zfs/*/iostats` or `zpool list -Hp` ([Beszel][bz-rd]).
    - **Permissions & cost:** No prompt, root, or helper; sysfs/procfs reads cost a few milliseconds every 10th tick.
    - **Risk:** Standard Linux `smartctl` usually requires root, and sysfs paths here are `UNVERIFIED` on live Linux
      hardware.

11. **Raycast AI fleet query tool (Later, S)**
    - **Data source:** Raycast `tools[]` manifest (`src/tools/*.ts`) + `ai.yaml` evals ([Raycast AI][rc-ai]), reading
      Statglass's cached `latest()` snapshots or running a quick one-shot `once()`.
    - **Permissions & cost:** No prompt, root, or helper; Raycast-only (Tinycast ignores `tools[]`). Minimal cost from cache.
    - **Risk:** Raycast Store review requires `ai.yaml` evals, and cached snapshots must state sample age clearly.

12. **App-grouped & tree processes (Later, M)**
    - **Data source:** Swift helper `dlsym("responsibility_get_pid_responsible_for_pid")` on Mac ([Stats][st-ram]), plus
      pure parent-child tree aggregation from `ppid` already present in `Snapshot.processes` for Linux and fallback Mac.
    - **Permissions & cost:** No prompt or root; `ppid` tree costs zero extra reads, while helper grouping is in-process.
    - **Risk:** `responsibility_get_pid_responsible_for_pid` is a private macOS C symbol and could disappear in future macOS.

13. **Error logs (`journalctl`/`log`) (Later, M)**
    - **Data source:** Mac `/usr/bin/log show --last 5m --style compact --predicate 'messageType == error'` (877 ms on
      this Mac, 4,961 lines / 757 KB — cap via `tail -n 100`); Linux `journalctl -p err..emerg -n 50 --no-pager`
      ([Beszel][bz-sd]).
    - **Permissions & cost:** No prompt or helper on Mac; nearly 1 s and large output on Mac, so fetch only when requested.
    - **Risk:** Linux system journals fail without root unless the SSH user belongs to `systemd-journal` or `adm`.

## Rejected Ideas

- **Weather & astronomy** ([iStat Menus][is], [Stats #3765][s3765]): Needs external weather APIs and location; off-mission.
- **Built-in SSH terminal & SFTP browser** ([ServerCat][sc]): Raycast/Tinycast have no PTY; Statglass already opens Terminal.
- **Remote Linux monitoring agent** ([Beszel][bz], [Netdata][nd]): Breaks Statglass's zero-install agentless SSH advantage.
- **Apple Watch battery via iPhone** ([Stats #3727][s3727]): macOS offers no public unprivileged API for paired Watch charge.
- **Fan control & root daemons** ([iStat Menus][is], [Stats][st-smc]): Explicitly set aside; requires a privileged root
  helper.

## Sources

[bz]: https://github.com/henrygd/beszel/blob/main/agent/docker.go
[bz-w]: https://github.com/henrygd/beszel/blob/main/agent/wifi/wifi_darwin.go
[bz-sd]: https://github.com/henrygd/beszel/blob/main/agent/systemd.go
[bz-c]: https://github.com/henrygd/beszel/blob/main/agent/network_monitor_cert.go
[bz-rd]: https://github.com/henrygd/beszel/blob/main/agent/mdraid_linux.go
[bz-pk]: https://github.com/henrygd/beszel/blob/main/agent/package_updates.go
[bz-ext]: https://www.raycast.com/wyattjoh/beszel
[bt]: https://github.com/aristocratos/btop/blob/main/README.md
[dk-st]: https://docs.docker.com/reference/cli/docker/container/stats/
[gl]: https://github.com/nicolargo/glances/blob/develop/README.rst
[gl-w]: https://github.com/nicolargo/glances/tree/develop/glances/plugins/wifi
[gl-p]: https://github.com/nicolargo/glances/tree/develop/glances/plugins/ports
[gl-r]: https://github.com/nicolargo/glances/tree/develop/glances/plugins/raid
[is]: https://bjango.com/mac/istatmenus/
[lm]: https://www.raycast.com/wesbaker/launchd-monitor
[nd]: https://github.com/netdata/netdata/blob/master/README.md
[ns-ext]: https://www.raycast.com/koinzhang/network-speed
[pm]: https://www.raycast.com/lucaschultz/port-manager
[pw-ext]: https://www.raycast.com/sasivarnan/power-management
[rc-ai]: https://developers.raycast.com/ai/learn-core-concepts-of-ai-extensions.md
[sc]: https://servercat.app/
[sd]: https://github.com/systemd/systemd/blob/main/man/systemctl.xml
[sm-ai]: https://www.raycast.com/hossammourad/raycast-system-monitor
[sp-ext]: https://www.raycast.com/tonka3000/speedtest
[st-bat]: https://github.com/exelban/stats/blob/master/Modules/Battery/readers.swift#L165-L334
[st-net]: https://github.com/exelban/stats/blob/master/Modules/Net/readers.swift#L483-L652
[st-nt]: https://github.com/exelban/stats/blob/master/Modules/Net/settings.swift#L16-L264
[st-ram]: https://github.com/exelban/stats/blob/master/Modules/RAM/readers.swift#L183-L236
[st-s]: https://github.com/exelban/stats/blob/master/Modules/Sensors/values.swift#L615-L641
[st-smc]: https://github.com/exelban/stats/blob/master/SMC/smc.swift#L386-L466
[st-th]: https://github.com/exelban/stats/blob/master/Modules/CPU/readers.swift#L549-L591
[s1558]: https://github.com/exelban/stats/issues/1558
[s3450]: https://github.com/exelban/stats/issues/3450
[s3727]: https://github.com/exelban/stats/issues/3727
[s3765]: https://github.com/exelban/stats/issues/3765
[s3791]: https://github.com/exelban/stats/issues/3791
[s3805]: https://github.com/exelban/stats/issues/3805
[ts-cli]: https://tailscale.com/docs/reference/tailscale-cli
[ts-ext]: https://www.raycast.com/tailscale/tailscale

## Added after the Phase 5 build

Small follow-ups to what now exists. All are size S, and none is built.

- **Low battery alerts for Bluetooth devices.** Stats has them. The background check would read the same three commands.
- **Batteries and World Clock widgets.** Raycast's gauge template is made for battery levels. Raycast only.
- **Bluetooth batteries of a remote Mac.** The same commands over SSH. Little use for a headless machine.

Checked by a second reader on 2026-12-15: nine links, six Stats issue titles, and the `netstat`, CoreWLAN, `top`, `pmset` and
`launchctl` claims. All held.
