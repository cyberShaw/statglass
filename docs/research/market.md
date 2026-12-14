# Raycast Stat Monitor: Competitor, API & Remote SSH Market Scan

**Research Date:** 2026-12-14
**Scope:** Read-only scan of `raycast/extensions` (3,819 dirs on `main`), `raycast.com` Store pages, `developers.raycast.com` (API `2.16.0`), `manual.raycast.com`, and 8 remote/CLI monitoring tools.

---

## Part 1: Raycast Store Extensions (System, Process, GPU, Battery, Network, Temps, Server, SSH, Tailscale, Docker, Uptime)

Source URLs checked `2026-12-14`: `https://api.github.com/repos/raycast/extensions/git/trees/main`, per-extension `https://raw.githubusercontent.com/raycast/extensions/main/extensions/<dir>/package.json` + `src/`, and `https://www.raycast.com/<owner_or_author>/<name>`.
*Note: Only 1 of 3,819 extensions (`GPU Fleet Monitor`) polls remote hosts over SSH for live stats; zero extensions offer general-purpose agentless SSH/Tailscale system+process+Docker+temp monitoring.*

### 1A. System Stats, Processes, GPU, Battery, Network Speed & Temperatures

| Name (Store URL) | Author | Installs (2026-12-14) | Commands / Mode / Interval / Widgets / AI | Remote Live Stats (SSH/Tailscale)? |
|---|---|---:|---|---|
| [Kill Process](https://www.raycast.com/rolandleth/kill-process) | `rolandleth` | 872,833 | `Kill Process` (`view`); widgets: `top-cpu`, `top-memory`; 3 AI tools | No (local macOS/Win) |
| [Speedtest](https://www.raycast.com/tonka3000/speedtest) | `tonka3000` | 202,772 | `Test Internet Speed` (`view`); AI tool: `run-speedtest` | No (local Speedtest CLI) |
| [System Monitor](https://www.raycast.com/hossammourad/raycast-system-monitor) | `hossammourad` | 132,398 | `System Monitor` (`view`), `Menubar System Monitor` (`menu-bar`, `10s`); widget: `resources`; tool: `get-system-status` | No (local macOS only) |
| [Port Manager](https://www.raycast.com/lucaschultz/port-manager) | `lucaschultz` | 69,285 | `Kill Process Listening on` (`no-view`), `Named Ports` (`view`), `Open Ports` (`view`), `Open Ports in Menu Bar` (`menu-bar`, `1m`); 7 AI tools | No (local macOS/Win) |
| [Battery Health](https://www.raycast.com/o1y/battery-health) | `o1y` | 24,166 | `Show Battery Information` (`view`) | No (local macOS) |
| [Manage Services](https://www.raycast.com/erics118/brew-services) | `erics118` | 20,500 | `Manage Services` (`view`) | No (local Homebrew) |
| [Single Disk Eject](https://www.raycast.com/johndturn/single-disk-eject) | `johndturn` | 10,575 | `Eject Disk` (`view`) | No (local macOS/Win) |
| [System Information](https://www.raycast.com/Visual-Studio-Coder/system-information) | `Visual-Studio-Coder` | 9,600 | `View System Information` (`view`); 5 AI tools | No (local macOS/Win) |
| [Network Speed](https://www.raycast.com/koinzhang/network-speed) | `koinzhang` | 9,092 | `Test Network Speed` (`view`) | No (local `networkQuality`) |
| [Network Diagnostics](https://www.raycast.com/hmarr/network-diagnostics) | `hmarr` | 4,419 | `Network Diagnostics` (`view`) | No (local macOS) |
| [Battery Optimizer](https://www.raycast.com/Qetesh/battery-optimizer) | `Qetesh` | 3,448 | 3 cmds + `Battery Status View` (`view`), `Menu Bar` (`menu-bar`, `10m`) | No (local `bclm`/`batt`) |
| [Ping](https://www.raycast.com/stevensd2m/ping) | `stevensd2m` | 3,337 | `Ping Domain` (`view`) | No (ICMP ping only) |
| [Restart System Processes](https://www.raycast.com/muzhen_gaming/restart-system-processes) | `muzhen_gaming` | 3,317 | `Restart System Processes` (`view`) | No (local macOS) |
| [Power Management](https://www.raycast.com/sasivarnan/power-management) | `sasivarnan` | 2,953 | 5 cmds + `Low Power Mode Menu Bar` (`menu-bar`, `10m`); widget: `low-power-mode` | No (local macOS) |
| [Battery Menu Bar](https://www.raycast.com/panrafal/battery-menubar) | `panrafal` | 2,317 | `Show Battery Info in Menu Bar` (`menu-bar`, `30s`) | No (local macOS) |
| [Doorstopper](https://www.raycast.com/roele/doorstopper) | `roele` | 2,274 | 6 cmds + `Doorstopper Status Menu Bar` (`menu-bar`, `1m`); widget: `doorstopper-status` | No (local macOS) |
| [Uptime](https://www.raycast.com/iaroslav_naiden/uptime) | `iaroslav_naiden` | 1,570 | `View Uptime` (`view`) | No (local macOS) |
| [Diskutil](https://www.raycast.com/Globolo/diskutil-mac) / [Disk Utility](https://www.raycast.com/stelo/diskutil) | `Globolo` / `stelo` | 1,469 / 1,315 | `Run Diskutil` (`view`) / `Create Volume`, `Show Volumes` (`view`) | No (local macOS) |
| [Disk Usage](https://www.raycast.com/easymikey/disk-usage) | `easymikey` | 1,435 | `Disk Usage` (`view`) | No (local macOS) |
| [Port Manager (Win)](https://www.raycast.com/dleteliers_/ports) | `dleteliers_` | 1,406 | `Manage Open Ports` (`view`), `Kill Port` (`no-view`) | No (local Windows) |
| [Network Menubar Monitor](https://www.raycast.com/iaroslav_naiden/network-menubar-monitor) | `iaroslav_naiden` | 1,369 | `Network Menubar` (`menu-bar`, `10s`) | No (local macOS) |
| [Lemniscate \| System Monitor](https://www.raycast.com/zhassulan_abdrakhmanov/lemniscate-system-monitor) | `zhassulan_abdrakhmanov` | 534 | `Show System Information` (`view`) | No (local macOS/Win) |
| [Kill MCP Servers](https://www.raycast.com/baptiste-jn/kill-mcp) | `baptiste-jn` | 371 | `List MCP Servers` (`view`) | No (local macOS) |
| [Dev Servers](https://www.raycast.com/tavlean/dev-servers) | `tavlean` | 311 | `Dev Servers` (`view`), `Start Dev Server` (`view`), `Menu Bar` (`menu-bar`, `1m`) | No (local macOS) |
| [Fan Control](https://www.raycast.com/samuelbelo/fan-control) | `samuelbelo` | 217 | `Control Fans` (`view`), `Set`/`Auto`/`Toggle` (`no-view`, `1m`) | No (local `smctl`) |
| [Launchd Monitor](https://www.raycast.com/wesbaker/launchd-monitor) | `wesbaker` | 216 | `Launchd Job Status` (`menu-bar`, `5m`) | No (local macOS) |
| [Geoping](https://www.raycast.com/chiroyce/geoping) | `chiroyce` | 165 | `Ping` (`view`) (pings Tailscale DERP relays) | No (DERP latency only) |
| [Network Hogs](https://www.raycast.com/0xdhrv/network-hogs) | `0xdhrv` | 132 | `Network Hogs` (`view`), `Top Network App` (`menu-bar`, `1m`); widget + AI tool | No (local macOS) |
| [Ping Menu](https://www.raycast.com/domonkos_nagy/ping-menu) | `domonkos_nagy` | 120 | `Ping Monitor` (`menu-bar`, `10s`) | No (ICMP latency to google.com) |
| [**GPU Fleet Monitor**](https://www.raycast.com/kazzart/gpu-fleet-monitor) | `kazzart` | **89** | `GPU Fleet` (`view`) | **YES (agentless SSH)**: `ssh -o BatchMode=yes` runs `nvidia-smi` + `/proc/stat` + `ps` across `~/.ssh/config` hosts |
| [Battery Drain](https://www.raycast.com/muratfe/battery-drain) | `muratfe` | 65 | `Battery Drain` (`menu-bar`, `2m`), `Diagnose Battery Drain` (`view`) | No (local macOS watts/procs) |
| [Globalping](https://www.raycast.com/globalping/globalping) | `globalping` | 60 | `Ping`, `DNS`, `HTTP`, `MTR`, `Traceroute` (`view`) | No (remote probe API) |
| [System Status](https://www.raycast.com/JamexCEO/system-status) | `JamexCEO` | 46 | `System Status` (`view`) | No (local Windows) |
| [Portreaper](https://www.raycast.com/fhf1121/portreaper) | `fhf1121` | 40 | `Search Ports` (`view`) | No (local macOS) |
| [Mac Performance Monitor](https://www.raycast.com/SARRAF/mac-performance-monitor) | `SARRAF` | 26 | `Dashboard`, `Memory`, `CPU`, `GPU`, `Disk`, `Power & Thermals` (`view`), `Copy AI Instructions` (`no-view`) | No (reads local companion app DB) |
| [Fans & Temperatures](https://www.raycast.com/arturious/fans-temperatures) | `arturious` | 26 | `Show Fans & Temperatures` (`view`), `Toggle Fans Auto/Max` (`no-view`) | No (local macOS) |
| [FanBar](https://www.raycast.com/JarinHe/fanbar) | `JarinHe` | 17 | `Switch Preset`, `Fan Status`, `Fixed RPM` (`view`), `Automatic` (`no-view`), `Menu Bar` (`menu-bar`, `1m`) | No (local macOS) |
| [Mac Fan Control](https://www.raycast.com/triuzzi/mac-fan-control) | `triuzzi` | 9 | 7 cmds + `Fan Menu Bar` (`menu-bar`, `1m`) | No (local SMC) |
| [Pitchfork Daemons](https://www.raycast.com/dieter_luypaert/pitchfork-daemons) | `dieter_luypaert` | 3 | `Search Daemons` (`view`), `Running Daemons` (`menu-bar`, `30s`) | No (local Pitchfork CLI) |

### 1B. Server Monitoring, SSH Hosts, Tailscale, Docker & Uptime

| Name (Store URL) | Author | Installs (2026-12-14) | Commands / Mode / Interval / Widgets / AI | Remote Live Stats (SSH/Tailscale)? |
|---|---|---:|---|---|
| [Docker](https://www.raycast.com/priithaamer/docker) | `priithaamer` | 58,016 | `Manage Containers`, `Manage Compose Projects`, `Manage Images` (`view`) | No (uses local Docker CLI/socket context) |
| [Tailscale](https://www.raycast.com/tailscale/tailscale) | `tailscale` | 19,766 | 12 cmds (`devices`, `my-devices`, `services`, `exit`, `netcheck`, `status` `1m`, etc.) + `Menu Bar Tailscale` (`menu-bar`, `10s`); 2 widgets | No (online status/IPs/exit nodes/netcheck only; no CPU/RAM/disk) |
| [Connect to VPN](https://www.raycast.com/rasmusbe/connect-to-vpn) | `rasmusbe` | 13,601 | `Toggle Last Used` (`no-view`), `Show Network Services` (`view`), `Network Services` (`menu-bar`, `30s`); widget: `vpn-services` | No (macOS VPN toggles) |
| [SSH Connection Manager](https://www.raycast.com/dimagrossman/ssh-manager) | `dimagrossman` | 12,609 | `Create New Connection`, `Show Connections` (`view`) | No (launches SSH; no stats) |
| [Docker Hub](https://www.raycast.com/k8scat/dockerhub) | `k8scat` | 7,113 | 5 `view` cmds (`Search Images`, `Repository`, `Extensions`, `Plugins`, `Token`) | No (Docker Hub registry) |
| [Wireguard](https://www.raycast.com/sbugzhu/wireguard) | `sbugzhu` | 4,992 | `Wireguard` (`view`), `Disconnect All Connections` (`no-view`) | No (VPN toggle) |
| [Get SSH Key](https://www.raycast.com/Theon/get-ssh-key) | `Theon` | 4,415 | `Copy SSH Key` (`no-view`), `List SSH Key` (`view`) | No (reads local `~/.ssh`) |
| [Datadog](https://www.raycast.com/bgnfu7re/raycast-datadog) | `bgnfu7re` | 1,737 | `List Dashboards`, `Notebooks`, `Monitors`, `APM`, `RUM` (`view`) | No (SaaS API links only) |
| [Grafana](https://www.raycast.com/Francois/grafana) | `Francois` | 1,584 | 7 `view` cmds (`Search Dashboards`, `Annotations`, `Explore`, `Saved Queries`, `Pages`) | No (Grafana API search/open) |
| [SSH Tunnel Manager](https://www.raycast.com/MinatoHikari/ssh-tunnel-manager) | `MinatoHikari` | 1,503 | `Manage Tunnels` (`view`) | No (port forwarding only) |
| [Proxmox](https://www.raycast.com/CzBiX/proxmox) | `CzBiX` | 1,465 | `Manage VMs`, `Manage Storage`, `Manage Servers` (`view`) | No (Proxmox HTTPS API, not SSH/Tailscale) |
| [Kubernetes](https://www.raycast.com/justin0u0/kubernetes) | `justin0u0` | 1,265 | 17 `view` cmds (`Get Pods`, `Nodes`, `Deployments`, etc.) | No (`kubectl` / kubeconfig) |
| [Open Docker](https://www.raycast.com/k4lok/open-docker) | `k4lok` | 1,096 | `Open Docker Desktop` (`no-view`) | No |
| [OrbStack](https://www.raycast.com/nicholasq/orbstack) | `nicholasq` | 930 | `Machine List`, `Machine Create`, `Container List` (`view`); 8 AI tools | No (local OrbStack VMs/containers) |
| [Better Stack](https://www.raycast.com/andreaselia/better-uptime) | `andreaselia` | 829 | 9 `view` cmds; 4 widgets; 7 AI tools | No (SaaS HTTP uptime API) |
| [Uptime Kuma](https://www.raycast.com/MarlburroW/uptime-kuma) | `MarlburroW` | 818 | `Show Monitors` (`view`) | No (Uptime Kuma API) |
| [DigitalOcean](https://www.raycast.com/shukantpal/digitalocean) | `shukantpal` | 740 | 7 `view` cmds (`Search Droplets`, `Databases`, `K8s`, etc.) | No (cloud API inventory) |
| [Coolify](https://www.raycast.com/xmok/coolify) | `xmok` | 659 | 6 `view` cmds + `Menu Bar Deployments` (`menu-bar`, `15m`) | No (Coolify HTTP API) |
| [Hetzner](https://www.raycast.com/alex-w0/hetzner) | `alex-w0` | 568 | `Add Project`, `Manage Projects`, `Manage Servers` (`view`) | No (Hetzner Cloud API) |
| [MonitorMate](https://www.raycast.com/MuhaddiMu/monitor-mate) | `MuhaddiMu` | 350 | `Show Dashboard`, `Add Resource` (`view`), `Check Status` (`no-view`, `2m`) | No (HTTP/URL ping checks only) |
| [Beszel](https://www.raycast.com/wyattjoh/beszel) | `wyattjoh` | 327 | `Search Beszel Systems` (`view`); AI tool: `get-system` | No (queries `beszel-hub` API; requires `beszel-agent` on hosts) |
| [Teleport](https://www.raycast.com/lamberttraccard/teleport) | `lamberttraccard` | 320 | `Login`/`Logout` (`no-view`), `List Databases`/`Servers`/`Apps`/`K8s` (`view`) | No (Teleport `tsh` launcher) |
| [NetBird](https://www.raycast.com/mi7chal/netbird) | `mi7chal` | 238 | 4 `no-view` + 5 `view` cmds (`Show Peers`, `Networks`, `Exit Nodes`, `Status`) | No (VPN peer status only) |
| [Colima](https://www.raycast.com/MiskaMyasa/colima) | `MiskaMyasa` | 234 | 5 `view` cmds (`List Colima Instances`, `Containers`, `Images`, etc.) | No (local Colima VM) |
| [Dokploy](https://www.raycast.com/xmok/dokploy) | `xmok` | 218 | `Instances`, `Deploy Service`, `Deployments` (`view`), `Server Health` (`menu-bar`, `15m`); 9 AI tools | No (Dokploy HTTP API) |
| [UptimeRobot](https://www.raycast.com/xmok/uptime-robot) | `xmok` | 198 | `Account Details`, `Monitors` (`view`) | No (SaaS API) |
| [SSH Image Drop](https://www.raycast.com/wjsong/ssh-image-drop) | `wjsong` | 132 | `Send File`, `Manage Servers` (`view`), `Send Clipboard`/`Pull File` (`no-view`) | No (file transfer only) |
| [Apple Container](https://www.raycast.com/davireisvieira/apple-container) | `davireisvieira` | 127 | 4 `view` cmds + `Running Containers` (`menu-bar`, `1m`) | No (local Apple `container` CLI) |
| [VPS Explorer](https://www.raycast.com/Abdullah-Dev115/vps-explorer) | `Abdullah-Dev115` | 79 | `Browse VPS Files` (`view`) | No (SFTP file browser only) |
| [OpenStatus](https://www.raycast.com/thibaultleouay/openstatus) | `thibaultleouay` | 68 | 5 `view` cmds; 6 AI tools | No (SaaS status API) |
| [Zabbix](https://www.raycast.com/massimiliano_pasquini/raycast-zabbix) | `massimiliano_pasquini` | 8 | `Problems`, `Hosts` (`view`) | No (Zabbix JSON-RPC API; agent/SNMP) |
| [Gatus Status](https://www.raycast.com/romain_lajeunesse/gatus-status) | `romain_lajeunesse` | 5 | `Gatus Statuses` (`view`) | No (Gatus HTTP API) |
| [Phare.io Uptime](https://www.raycast.com/ApopeOS/phare-io-uptime) | `ApopeOS` | 5 | `Show All Monitors`, `Create Monitor` (`view`) | No (SaaS API) |
| [Hostbeam](https://www.raycast.com/PunkABeat/hostbeam) | `PunkABeat` | 2 | `Beam Clipboard`, `Beam Selected Files` (`no-view`), `Recent Beams`, `Switch Host` (`view`) | No (drives Hostbeam Mac app) |
| [Uptimely](https://www.raycast.com/devinosolutions/uptimely) | `devinosolutions` | NOT_SHOWN | `Search Monitors`, `Recent Incidents`, `Add Monitor` (`view`), `Monitor Status` (`menu-bar`, `1h`); 2 tools | No (SaaS API) |

---

## Part 2: Current Raycast Extension API Facts (`developers.raycast.com`, verified 2026-12-14)

- **Menu-bar command interval minimum & lifecycle:**
  - `background-refresh.md` (`2026-12-14`): Minimum `interval` is **`10s`** (`"The minimum value is 10 seconds (10s), which should be used cautiously..."`). *Doc discrepancy:* `manifest.md` still states `"The minimum value is 1 minute (1m)."` under Command `interval`, but `background-refresh.md`, `changelog.md`, `.greptile/config.json`, and Store extensions (`raycast-system-monitor`, `tailscale`, `network-menubar-monitor`, `ping-menu`) enforce/use `10s`.
  - `menu-bar-commands.md`: `macOS`-only (`"Menubar commands aren't available on Windows."`). Not long-lived: Raycast loads on demand (from Root Search, `interval`, menu click, or restart-from-DB), keeps open only while `isLoading` is `true` or menu is open, then unloads.
- **Background refresh rules (`background-refresh.md`):**
  - Supported only on `no-view` and `menu-bar` commands (`interval` units: `s`, `m`, `h`, `d`).
  - Scheduling is not exact (macOS adjusts for energy/battery); commands are auto-terminated after a dynamic timeout to prevent overlapping runs.
  - Use `environment.launchType` (`LaunchType.Background` vs `LaunchType.UserInitiated`). Store installs start with background refresh **disabled** until first user open or preference toggle.
- **`widgets` manifest key (API 2.x — added `@raycast/api` `2.16.0` on `2026-12-10`):**
  - **Manifest & entry point (`manifest.md`, `widgets/getting-started.md`):** Declared in `widgets[]` -> `src/widgets/<name>.tsx`. Required: `name`, `title`, `description`; optional: `icon`, `interval`, `preferences` (`Preferences.Widgets.<WidgetName>`). Disallowed: `mode`, `subtitle`, `keywords`, `arguments`, `disabledByDefault`. Each widget can be added once; appears in single 4-card Root Search row (hides when typing).
  - **Render templates (`api-reference/widget.md`):** Exactly one of 7 templates: `Widget.Charts` (max 120 points; `null` breaks line), `Widget.Gauges` (`fraction` `0..1`), `Widget.List` (`tiles` or `rows`), `Widget.Media`, `Widget.Stats`, `Widget.Status`, `Widget.Timer` (+ `Widget.EmptyState`). Max **12 items** per template. No `Action.Push` / `SubmitForm` / `PickDate`; feedback/preferences/OAuth UI allowed only inside `actions` (`ActionPanel`).
  - **Interval & lifecycle (`widgets/lifecycle.md`):** Shortest `interval` is **`10s`** (`s`, `m`, `h`, `d`). `interval` applies **only while hidden**; while Root Search is open, the widget stays alive (supports `useEffect` timers/subscriptions; 5s grace period on hide). Run timeout: **30s** (`"Widget refresh timed out."`); action timeout: **~30s**. `environment.entryPointType === "widget"`, `launchType === LaunchType.Background`.
  - **Sizes (`api-reference/widget.md`):** User chooses width in 12-unit row: `3` (Quarter), `4` (Third), `6` (Half), `8` (Two-thirds), `9` (Three-quarters), `12` (Full). Items/page scale by width: `Charts`/`Stats`/`List tiles` (`1,1,2,2,3,4`), `Gauges` (`1,2,3,4,4,4`), `List rows` (`3,3,6,6,9,9`), pageable up to 4 pages (`⌘⇧↑`/`⌘⇧↓`).
- **AI tools (`api-reference/tool.md`, `ai/learn-core-concepts-of-ai-extensions.md`, `api-reference/ai.md`, `changelog.md`):**
  - Declared in `tools[]` -> `src/tools/<name>.ts(x)`; JSDoc on tool & `input` types guides LLM; `Tool.Confirmation<Input>` gates destructive actions.
  - `ai.yaml` / `ai` manifest: `instructions`, `evals` (required by Store review when adding tools), `skills` (`2.5.0`), `mcp` (`2.5.0`), `modelProvider` (`2.5.0`).
  - `functionalities: ["AI mention search"]` + `resourceProvider` (`2.10.0`) expose items in AI Chat `@` menu (fixed lists capped at 50 items).
  - `AI.ask` / `useAI` require Raycast Pro (`environment.canAccess(AI)`); rate limit: **10/minute, 100/hour**.
- **LocalStorage, Cache & Heap limits:**
  - `LocalStorage` (`storage.md`, `security.md`): Stored in Raycast's local **encrypted** SQLite DB (extension-scoped, shared across commands/widgets). Values: `string | number | boolean`. Exact byte cap: **UNVERIFIED** (none documented); docs state: `"The API is not meant to store large amounts of data. For this, use Node's built-in APIs to write files, e.g. to the extension's support directory."`
  - `Cache` (`cache.md`, `.greptile/config.json`): Stores lightweight index in memory and **unencrypted** string files on disk in `environment.supportPath` (do NOT store secrets in `Cache`). **Default capacity: 10 MB** (`Cache.Options.capacity`, LRU eviction).
  - **Heap memory (`security.md`, `changelog.md`):** Each extension runs in an isolated V8 worker thread with a limited heap (`Command Out of Memory` on overflow); exact MB ceiling is **UNVERIFIED** in public docs.
- **Detail markdown image rules (`detail.md`, `changelog.md`):**
  - `<Detail markdown={...} />` renders CommonMark. Supports remote `https://` URLs, bundled `assets/` filenames (`example.png`), built-in `${Icon.*}`, `~` home paths, SVG files, and `data:image/svg+xml;base64,...` URIs.
  - Query string sizing/tinting: `?raycast-width=250&raycast-height=250` and `?raycast-tintColor=blue` (note: prose mentions `raycast-tint-color`, code example uses `raycast-tintColor`); HTML `<img>` width/height attrs also supported. Max image byte/pixel limits: **UNVERIFIED** (none published).

### Store Review Rules — Exact Quotes (`2026-12-14`)

Source: `https://developers.raycast.com/basics/prepare-an-extension-for-store.md` (`#binary-dependencies-and-additional-configuration`, `#keychain-access`), `https://developers.raycast.com/information/best-practices.md` (`#handle-runtime-dependencies`), and `https://raw.githubusercontent.com/raycast/extensions/main/.greptile/config.json`.

- **Bundled binaries (`prepare-an-extension-for-store.md` & `.greptile/config.json`):**
  - `"Don't bundle opaque binaries where sources are unavailable or where it's unclear how they have been built."`
  - `"Don't bundle heavy binary dependencies in the extension – this would lead to an increased extension download size."`
  - `no-native-binaries` (`.greptile/config.json`): `"A PR (new extension or update) must not add prebuilt executables (Mach-O, ELF, .exe, .dll, .dylib, or extensionless executable files in assets/), committed minified build output, or helpers that are compiled at runtime (calling swiftc, clang, xcodebuild or cargo from TypeScript)."` (Use Swift `extensions-swift-tools` under `swift/` or Rust `extensions-rust-tools` under `rust/`.)
- **Downloading binaries (`prepare-an-extension-for-store.md`):**
  - `"Avoid asking users to perform additional downloads and try to automate as much as possible from the extension, especially if you are targeting non-developers."`
  - `"If you do end up downloading executable binaries in the background, please make sure it's done from a server that you don't have access to."`
  - `"Add additional integrity checks through hashes."`
- **Keychain access (`prepare-an-extension-for-store.md`):**
  - `"Extensions requesting Keychain Access will be rejected due to security concerns."`
  - `"If you can't work around this limitation, reach out to us on Slack or via feedback@raycast.com."`
- **Requiring external CLIs (`best-practices.md` & `prepare-an-extension-for-store.md`):**
  - `"Ideally, your extension doesn't depend on any runtime dependencies."`
  - `"In reality, sometimes locally installed apps or CLIs are required to perform functionality."`
  - `"If a command requires a runtime dependency to run (e.g. an app that needs to be installed by the user), show a helpful message."`
  - `"Calling known system binaries"` (e.g. macOS `/usr/bin/ssh`) is explicitly marked ✅ in `prepare-an-extension-for-store.md`.

---

## Part 3: Remote Monitoring Tools Over SSH (Collection Method & Expected Metrics)

| Tool (Source URL, 2026-12-14) | Collection Architecture | Metrics Shown |
|---|---|---|
| **ServerCat** ([servercat.app](https://servercat.app/)) | Plain SSH polling `/proc` (`/proc/stat`, `/proc/meminfo`, `/proc/diskstats`, `/proc/net/dev`) + CLI commands (`df`, `docker`). | Per-core CPU, GPU usage/procs, RAM/swap, disk usage & I/O, live network speeds & TCP/interfaces, Docker container stats/control, SSH terminal & snippets. |
| **ServerBox** ([lollipopkit/flutter_server_box](https://github.com/lollipopkit/flutter_server_box)) | Plain SSH/Mosh running shell probes over `/proc` + system CLIs by default; optional Rust `server_box_monitor` HTTP agent for push alerts/widgets/history. | CPU, RAM/swap, disk & I/O, S.M.A.R.T., network traffic, hardware sensors (temps/fans/voltages), NVIDIA/AMD GPU, Docker/Podman, systemd, processes, VMs (Proxmox/libvirt). |
| **Termius** ([termius.com](https://termius.com/)) | SSH/SFTP client only (no built-in metric collector/dashboard; users run `htop`/`df` or Snippets manually over SSH). | None natively; provides host groups, `~/.ssh`/vault sync, port forwarding, SFTP dual-pane browser, and multi-host command Snippets. |
| **rtop** ([rapidloop/rtop](https://github.com/rapidloop/rtop)) | Agentless Go CLI over SSH running `/bin/cat /proc/uptime`, `/proc/loadavg`, `/proc/meminfo`, `/proc/stat`, `/proc/net/dev`, `df`, `hostname -f`. | Hostname, uptime, load (1/5/15m), running/total procs, CPU breakdown (user/nice/sys/idle/iowait/steal), RAM/buffers/cached/swap, mounted FS used/free, per-NIC Rx/Tx. |
| **Beszel** ([henrygd/beszel](https://github.com/henrygd/beszel)) | Agent-based (`beszel-agent` Go binary/container on target pushes to `beszel-hub`; not agentless SSH). | CPU %, load average, RAM/swap/ZFS ARC, disk usage & I/O, network bandwidth, temperature sensors, NVIDIA/AMD GPU (usage/temp/power), per-container Docker/Podman stats, uptime alerts. |
| **Netdata** ([github.com/netdata/netdata](https://github.com/netdata/netdata)) | Agent-based per-second C/plugin daemon on each host (accessed via Web/Cloud or SSH port-forward; explicitly avoids SSH polling). | 2,000+ integrations at 1s granularity: per-core CPU, RAM, disk/I/O, network, temps/IPMI, GPUs, systemd, containers, processes (`Functions`), ML anomaly alerts. |
| **btop** ([aristocratos/btop](https://github.com/aristocratos/btop)) | Local C++ TUI reading `/proc`/`sysfs`/macOS APIs (monitored remotely only by running `btop` inside an interactive SSH shell). | Per-core CPU + temps/watts, RAM/disks/I/O, auto-scaled network RX/TX graphs, battery, process tree + signal sending, NVIDIA/AMD/Intel GPU util/VRAM/temp/power. |
| **glances** ([nicolargo/glances](https://github.com/nicolargo/glances)) | Local Python CLI/psutil or Client/Server (`glances -s` / `-c`) & REST WebUI (requires Glances installed on remote; can tunnel over SSH). | CPU, per-CPU, load, RAM/swap, disk I/O & FS, network rates, sensors, GPU, top processes, Docker/Podman/LXD/VMs, alerts, MCP server. |

**User-expected baseline for agentless SSH monitoring:** Hostname & uptime, 1/5/15m load, aggregate + per-core CPU %, RAM/swap/cached breakdown, disk mounts (`%` + I/O), live RX/TX network rates, top processes (with kill/inspect), temperatures/GPU (`nvidia-smi` / `sensors`) when present, and quick Docker container status—sourced cleanly from `/proc/*` + standard POSIX/Linux tools with zero remote agent install.
