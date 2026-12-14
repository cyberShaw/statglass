# Raycast System Monitor Extensions Inventory

Repos:
- **sysmon**: `extensions/system-monitor/` (author `hossammourad`, macOS-only, `package.json:7,245-247`)
- **lemni**: `extensions/lemniscate-system-monitor/` (author `zhassulan_abdrakhmanov`, macOS + Windows, `package.json:7-11`)

All file paths below are relative to the respective extension directory unless noted.

---

## 1. Surface Area: Commands, Views, Actions, Shortcuts, Preferences, Extras

### 1.1 Commands, Menu Bar, Widgets, AI Tools
| Ext | Type | Name / Title | Mode / Interval | Entry |
|---|---|---|---|---|
| sysmon | Command | `system-monitor` ("System Monitor") | `view` (`package.json:27-31`) | `src/system-monitor.tsx:15` |
| sysmon | Command | `menubar-system-monitor` ("Menubar System Monitor") | `menu-bar`, `interval: "10s"` (`package.json:33-93`) | `src/menubar-system-monitor.tsx:25` |
| sysmon | Widget | `resources` ("System Resources") | `Widget.Stats`, `interval: "1m"` (`package.json:248-255`) | `src/widgets/resources.tsx:29` |
| sysmon | AI Tool | `get-system-status` ("Get System Status") | Raycast AI (`package.json:95-101`, `ai.yaml:1-31`) | `src/tools/get-system-status.ts:28` |
| lemni | Command | `show-information` ("Show System Information") | `view` (`package.json:18-23`) | `src/show-information.tsx:13` |

- **lemni** has no menu-bar command, widget, AI tool, or preferences (`package.json:1-46`).

### 1.2 Views & Metrics (`sysmon` — `src/system-monitor.tsx:15-45`)
Sectioned `List` (`isShowingDetail`), polling only the active `selectedItemId` (except initial `execute: true` probes on CPU/Memory/Disk/Power):
- **Overview → `system-info`** (`src/SystemInfo/SystemInfo.tsx:20-134`): `Uptime`, `Processes` (count), `macOS` (`<release> (<build>)`), `Hostname` (stripped `.local`/`.lan`), `Model · Year`, `Identifier · Number`, `Chip · CPU Cores` (`<n> (<p>P + <e>E)`), `GPU · Cores`, `Memory` (notes shared w/ GPU if unified), `GPU Memory` (discrete only, `lines 126-128`), `Serial Number`.
- **CPU → `cpu`** (`src/Cpu/CpuMonitor.tsx:37-252`): Row tag (`Usage` %); Detail: `Chip · Cores`, `GPU Memory`, `Usage` tag w/ 10-char `▓░` bar, `Top Processes` (top 3 by CPU), `Per-Core` wrapping tags (`P1..Pn`/`E1..En` if IORegistry cluster map verified else `C1..Cn`, `src/lib/cpu-cores.ts:77-79`), `Temperature` (`avg` + `max` °C color-coded), `Fans` (`actual RPM (min–max)` or status), `Average Load (1 · 5 · 15 min)` color-coded by `load/cores`, `Uptime`.
- **Memory → `memory`** (`src/Memory/MemoryMonitor.tsx:52-129`): Row tag (colored by macOS `pressureLevel`, `src/lib/memory-pressure.ts:14-17`); Detail: `Usage` tag, `Used` (`GB / GB`), `Free` (`GB`), `Memory Pressure`, `Top Processes` (top 3 by RSS), `Active · Inactive` (`GB`), `Wired · Compressed` (`GB`), `Purgeable`, `Swap` (`used MB / total MB`).
- **Disk → `disk-boot` & `disk-volume:<mount>`** (`src/Disk/DiskMonitor.tsx:32-194`): One row per mounted `/` or `/Volumes/*` excluding `/Volumes/Recovery` (`src/lib/disk-info.ts:55-59`). Every row shows `Usage` tag, `Used`, `Free`, `Total` (GB), `External: Yes` (if different disk device from boot, `lines 68-69`). Boot row (`disk-boot`) adds `Physical Disk` section: `SMART Status`, `Device · Size`, `Medium · Protocol`, `File System`, `Container` (free/total), `I/O (<device>)` (`MB/s · tps · KB/t`).
- **Power → `power`** (`src/Power/PowerMonitor.tsx:35-166`): Row tag (battery % or `AC Power`); Detail: `Power Source`, `Battery Level` (or `Not available on this Mac`), `Charging`, `Cycle Count`, `Battery Condition`, `Battery Temperature` (°C if present), `Maximum Battery Capacity` (%), and when not on AC: `Time to charge`/`Time to discharge` (`HH:MM`), `Time on battery` (`HH:MM:SS`).
- **Network → `network`** (`src/Network/NetworkMonitor.tsx:15-135`): Row accessory (`↓ X/s ↑ Y/s`); Detail: `Download Speed`, `Upload Speed`, top 5 processes (`1 -> <name>`, `↓ X/s ↑ Y/s`).

### 1.3 Views & Metrics (`lemni` — `src/show-information.tsx:13-91`)
- Single `List` (`isShowingDetail`):
  - Row `"System Stats"` (`line 61`): inline SVG (`data:image/svg+xml`) showing 15-block bar gauges + integer `%` for `Mem` (`mem.active / mem.total * 100`, `line 29`) and `CPU0..CPUn` (`lines 25-28,108-202`).
  - Section `"Top Processes"` (`lines 63-88`): top 10 processes sorted descending by `cpu` (`lines 33-41`); accessory `CPU %`; detail metadata `PID`, `CPU` (`%`), `Memory` (`%`).

### 1.4 Menu Bar (`sysmon` — `src/menubar-system-monitor.tsx:146-279`) & Widget & AI Tool
- **Menu bar sections**: `System Info` (`macOS` release), `Storage` (all volumes, clickable to pin `storage`), `CPU` (`CPU Usage`, pin `cpu`), `Temperature` (`CPU Temperature`, pin `temperature`), `Memory` (`Memory Usage`, pin `memory`), `Network` (`Network Usage`, pin `network`), `Power` (`Battery`, pin `battery`), footer `Open Activity Monitor`. Title shows pinned stat (`getPinnedTitle`, `lines 113-144`; `"network"` pins `↓ <down>/s` only).
- **Widget `resources`** (`src/widgets/resources.tsx:44-81`): `Widget.Stats` showing `CPU` (`%`, green/yellow >=60/red >=85) and `Memory · <pressureLevel>` (`%`, blue if `Normal` else red; tooltip shows GB used/total + swap MB).
- **AI tool `get-system-status`** (`src/tools/get-system-status.ts:28-60`): Returns `{ sampledAt, cpuUsagePercent, memory: { totalGB, usedGB, pressure, swapUsedMB }, disks: [{ name, totalGB, availableGB, isExternal }], battery: { levelPercent, charging, onAcPower, condition } | null }`.

### 1.5 Actions & Keyboard Shortcuts
| Ext | Scope | Actions | Shortcut | Ref |
|---|---|---|---|---|
| sysmon | All panes | `Open Activity Monitor` (AppleScript clicks radio 1/2/3/4/5), `Open System Settings`, `Open System Information`, `Copy System Report` | None defined | `src/components/Actions.tsx:47-58`, `src/utils.ts:52-84` |
| sysmon | `SystemInfo` | `Copy Info` submenu (copies up to 10 non-`Unknown` fields) | `Keyboard.Shortcut.Common.Copy` (`⌘⇧C` per `CHANGELOG.md:13`) | `src/SystemInfo/SystemInfo.tsx:44-53` |
| sysmon | `MenuBarExtra` | Toggle pin on 6 stat items (`LocalStorage`); `Open Activity Monitor` | None | `src/menubar-system-monitor.tsx:57-78,178-276` |
| sysmon | `Widget` | `Open System Monitor`, `Refresh Resources` | None | `src/widgets/resources.tsx:48-55` |
| lemni | Process row | `Kill Process` (`Action.Style.Destructive`, immediate `kill -9 <pid>` / `taskkill /F /PID <pid>`), `Copy PID` | None defined | `src/show-information.tsx:81-84,93-106` |

### 1.6 Preferences (`sysmon` only — `package.json:37-91,133-244`)
- **Extension**: `defaultView` (`system-info` | `cpu` | `memory` | `disk` | `power` | `network`), `displayModeCpu` (`used`), `displayModeBattery` (`free`), `displayModeDisk` (`free`), `displayModeMemory` (`used`).
- **Menu bar**: `customIconUrl`, `cpuMenubarFormat` (`<PERCENT> %`), `memoryMenubarFormat` (`<PERCENT> % (<VALUE> GB / <TOTAL> GB)`), `networkMenubarFormat` (`↓ <DOWN>/s ↑ <UP>/s`), `diskMenubarFormat` (`<VALUE> GB / <TOTAL> GB`), `powerMenubarFormat` (`<PERCENT> %`); also `<BR>` and `<MODE>` tags (`src/menubar-system-monitor.tsx:105-110`).

---

## 2. Metric Collection & Refresh Intervals

| Ext | Metric | Collection Method (Binary + Args / API) | Interval / Trigger | Ref |
|---|---|---|---|---|
| sysmon | CPU total % (pane) | `os-utils` `cpuUsage()` | Mount + `1000ms` active | `src/Cpu/CpuMonitor.tsx:44-65` |
| sysmon | CPU per-core % | `os.cpus()` tick delta; cluster map `/usr/sbin/ioreg -r -d 1 -k cluster-type` | `1000ms` active (ioreg once) | `src/lib/cpu-stats.ts:31-61`, `src/lib/cpu-cores.ts:63-69` |
| sysmon | CPU load avg | `os.loadavg()` | `10000ms` active | `src/Cpu/CpuMonitor.tsx:126-142` |
| sysmon | Uptime | `os-utils` `sysUptime()` | `1000ms` (CPU) / `5000ms` (SysInfo) | `src/Cpu/CpuUtils.ts:34`, `src/Cpu/CpuMonitor.tsx:150-154`, `src/SystemInfo/SystemInfo.tsx:18,81-85` |
| sysmon | CPU temperature | `execFile("assets/temperature-reader")` (timeout 5s) | `3000ms` active | `src/Temperature/TemperatureUtils.ts:36-39`, `src/Cpu/CpuMonitor.tsx:162-166` |
| sysmon | Fan RPM | `execFile("assets/smc-fan-reader")` (timeout 5s) | `3000ms` active | `src/Fan/FanUtils.ts:59,68`, `src/Cpu/CpuMonitor.tsx:174-178` |
| sysmon | Top processes (CPU/Mem) | `/bin/ps -axo pid=,pcpu=,pmem=,rss=,ppid=,user=,etime=,command= -r` (or `-m`) | `5000ms` active | `src/lib/process-list.ts:63-77`, `src/Cpu/CpuMonitor.tsx:66-70`, `src/Memory/MemoryMonitor.tsx:66-70` |
| sysmon | Process count | `/bin/ps -axo pid=` | `5000ms` SysInfo active | `src/lib/process-list.ts:80-83`, `src/SystemInfo/SystemInfo.tsx:18,75-85` |
| sysmon | Memory & pressure | 7 parallel cmds: `sysctl -n hw.pagesize`, `hw.memsize`, `vm.page_pageable_internal_count`, `vm.page_purgeable_count`, `vm.swapusage`, `kern.memorystatus_vm_pressure_level`, `/usr/bin/vm_stat` | Mount + `1000ms` active | `src/lib/memory-stats.ts:30-46`, `src/Memory/MemoryMonitor.tsx:53,61-65` |
| sysmon | Disk volumes | `/bin/df -kP` | Mount + `45000ms` active | `src/lib/disk-info.ts:83-85`, `src/Disk/DiskMonitor.tsx:21,65-72` |
| sysmon | Boot disk health/APFS | `/usr/sbin/diskutil info /`, `diskutil info <diskN>`, `/usr/sbin/system_profiler SPStorageDataType` | `45000ms` boot active | `src/lib/disk-info.ts:87-130`, `src/Disk/DiskMonitor.tsx:52-72` |
| sysmon | Boot disk I/O | `/usr/sbin/diskutil info /` + `/usr/sbin/iostat -d <dev> 1 2` | `12000ms` boot active (10s TTL) | `src/lib/disk-throughput.ts:15,27,94`, `src/Disk/DiskMonitor.tsx:22,80-84` |
| sysmon | Power / Battery | `/usr/sbin/ioreg -arn AppleSmartBattery` (`plist`), `/usr/bin/pmset -g batt`, `/usr/sbin/system_profiler SPPowerDataType` (24h cache) | Mount + `1000ms` active | `src/Power/PowerUtils.ts:57-98`, `src/Power/PowerMonitor.tsx:59-63` |
| sysmon | Time on battery | `spawn("/usr/bin/pmset", ["-g", "log"])` tail 5000 lines | `60000ms` active on batt | `src/Power/PowerUtils.ts:100-110`, `src/Power/PowerMonitor.tsx:107-111` |
| sysmon | Network throughput | `/usr/bin/nettop -P -L 1 -k time,interface,state,rx_dupe,rx_ooo,re-tx,rtt_avg,rcvsize,tx_win,tc_class,tc_mgt,cc_algo,P,C,R,W,arch` | `1000ms` active (`!isLoading` guard) | `src/Network/NetworkUtils.ts:3-24`, `src/Network/NetworkMonitor.tsx:82-86` |
| sysmon | Hardware & OS | `/usr/sbin/system_profiler SPHardwareDataType` & `SPDisplaysDataType`, `/usr/sbin/ioreg -ar -k product-name -d1`, `/usr/bin/sw_vers` | Once (HW cached permanently) | `src/lib/hardware-info.ts:70-74`, `src/lib/model-year.ts:24`, `src/lib/os-version.ts:13` |
| sysmon | Menu bar (BG / Open) | BG: only `os.cpus()` if pin=`cpu`, or `fs/promises.statfs("/")` if pin=`storage`. Open: all 7 collectors in `Promise.all` | BG `10s` (`package.json:92`); Open `2000ms` | `src/menubar/collect-snapshot.ts:42-78,194-229`, `src/menubar-system-monitor.tsx:87-96` |
| sysmon | Widget & AI Tool | `os.cpus()` 250ms delta + `getMemoryStats()` (Widget); AI adds `calculateDiskStorage()` + `getBatteryData()` | Widget `1m` BG + `15000ms` visible; AI on-demand | `src/widgets/resources.tsx:8-27,40`, `src/tools/get-system-status.ts:19-34` |
| lemni | CPU, Mem, Processes | `Promise.all([si.currentLoad(), si.mem(), si.processes()])` (`systeminformation`) | `2000ms` `setInterval` | `src/show-information.tsx:24,55` |

---

## 3. Caching & Locking Design (`sysmon` `src/menubar/`)

- **Problem solved (`collection-lease.ts`)**: Raycast's `10s` background refresh launches separate worker processes; if a collection stalls or overlaps another background trigger, concurrent workers would spawn overlapping subprocesses and race on snapshot writes (`src/menubar/collection-lease.ts:131`, `CHANGELOG.md:35`).
- **Cross-process atomic lease (`src/menubar/collection-lease.ts:132-226`)**:
  - `loadMenuBarSnapshot` acquires `supportPath/menubar-collection-v1.lock` via `withCollectionLease` **only** on `LaunchType.Background` (`src/menubar/load-snapshot.ts:10,46-57`); `UserInitiated` launches skip the lock (`lines 59-61`).
  - Lock acquisition creates the directory atomically (`mkdir(lockDirectory)`), writes `owner.json` (`{ ownerId, acquiredAt }`, `flag: "wx"`, `lines 160-171`). If `EEXIST`, returns `{ status: "active", ageMs }` immediately without running collectors (`lines 184-187`).
  - Release verifies `owner.ownerId === ownerId` before `rm` (`lines 81-86`), so an expired owner finishing late cannot delete a newer owner's lock.
  - Stale recovery (`DEFAULT_COLLECTION_LEASE_STALE_MS = 20_000`, `line 5`): acquires secondary `<lock>.recovery.lock` guard (`acquireRecoveryGuard`, `lines 88-129`), re-verifies age, atomically `rename`s stale lock to `<lock>.stale-<uuid>`, and `rm`s it (`lines 189-207`).
- **Snapshot cache (`src/menubar/snapshot-cache.ts:8-209`)**:
  - Key `menubar-snapshot-v2`, `schemaVersion: 2`; deletes legacy `menubar-data` and `menubar-snapshot-v1` (`lines 8-10,183-189`).
  - `parseMenuBarSnapshot` enforces `<= 64 KB`, valid finite bounds on all 8 `SnapshotValue` entries, `collectedAt <= now + 5m`, `collectionDurationMs <= 60_000` (`lines 11,112-176`).
  - `writeMenuBarSnapshot` refuses to write unless at least one field has `status === "fresh"` (`line 193`).
- **Other caches**: `hardware-info-v4` permanent Raycast `Cache` (`src/lib/hardware-info.ts:7,60,96`, validated by `src/lib/cache-validation.ts:35-42`); `battery-condition-v2` 24h TTL + `battery-max-capacity` permanent fallback (`src/Power/PowerUtils.ts:8-28,81-85`); `cachedClusterTypes` promise singleton (`src/lib/cpu-cores.ts:60-69`); `disk-throughput` 10s TTL + `inFlight` boolean (`src/lib/disk-throughput.ts:15-20,78-90`). **lemni** has no caching or locking.

---

## 4. Native Helpers (`sysmon` `tools/*.m`)

Both compiled as universal (`arm64` + `x86_64`) binaries via `prebuild` into `assets/` (`package.json:131`). **lemni** has no native helpers.
- **`tools/temp-reader.m`** (`assets/temperature-reader`):
  - **APIs / Keys**: Private `IOHIDEventSystemClient` (`Create`, `SetMatching`, `CopyServices`, `IOHIDServiceClientCopyEvent`, `IOHIDEventGetFloatValue`) matching `PrimaryUsagePage: 0xff00`, `PrimaryUsage: 5` (`lines 20-24,34-39`), reading `Product` property (`line 31`) and `kIOHIDEventTypeTemperature` (`15`, `line 9`), filtering `0 < temp < 130` (`line 40`). Also queries `sysctlbyname` for `machdep.cpu.brand_string`, `hw.ncpu`, `hw.model` (`lines 83-106`).
  - **Output**: Single-line JSON `{ sensors: [{ name, temperature }], cpuAverage, cpuMax, gpuAverage, isAppleSilicon, sensorAvailable, chipModel, coreCount, machineModel, dieSensorCount }` (`lines 108-124`).
  - **Known gaps (M3/M4/M5 & newer Apple Silicon)**:
    - Classifies CPU temps solely by `[lower containsString:@"die"]` (`"PMU tdie*"`, `line 55`) and GPU by `containsString:@"gpu"` (`line 58`). If M3/M4/M5 or newer macOS exposes sensors without `"die"` in `Product` (or hides `0xff00:5` HID services from unprivileged clients), `dieSensorCount` is `0` and `cpuAverage`/`cpuMax` are `-1` (`line 63`) even when other sensors exist (`sensorAvailable: true`, `line 114`).
    - `gpuAverage`, `machineModel`, and `sensors[]` are parsed/cached (`src/Temperature/TemperatureUtils.ts:14,57-66`) but never rendered in UI.
- **`tools/smc-fan-reader.m`** (`assets/smc-fan-reader`):
  - **APIs / Keys**: IOKit `IOServiceOpen` on `AppleSMCKeysEndpoint` (Apple Silicon) or `AppleSMC` (Intel) (`lines 86-98`), selector `kKernelIndexSMC = 2`, `kSMCGetKeyInfo = 9`, `kSMCReadKey = 5` (`lines 28-30`). Reads `FNum` (`ui8`, falls back to `2` if `0` or `> 4`, `lines 148-151`), then `F%dAc`, `F%dMn`, `F%dMx` (`lines 157-163`). Decodes `flt ` (`0x666C7420`, host-endian `memcpy`), `fpe2` (`0x66706532`, big-endian / 4), `ui16`, `ui8` (`lines 32-84`).
  - **Output**: JSON `{ available, fans: [{ index, actualRpm, minRpm, maxRpm }] }` (`lines 179-183`); exits `1` if `SMCOpen()` fails (`lines 144-146`).
  - **Known gaps**: No fan labels (`F%dID`), no target RPM, no fan control; `FNum > 4` silently clamps to `2` (`line 149`); `readUi8Key` ignores `dataType` (`lines 130-137`); `IOServiceOpen` denial or SMC key changes on newer M-series/macOS exits `1` → `"Fan reader failed"` (`src/Fan/FanUtils.ts:26,69-70`).

---

## 5. Weaknesses & Missing Features to Beat (Code-Verified)

- **No GPU utilization/temp UI**:
  - *sysmon*: **Confirmed**. Only static `SPDisplaysDataType` (`src/lib/hardware-info.ts:41-57`); `gpuAverage` from `temp-reader.m:112` is unused in UI (`src/Cpu/CpuMonitor.tsx`, `src/menubar-system-monitor.tsx`).
  - *lemni*: **Confirmed**. Zero GPU reads (`src/show-information.tsx:24`).
- **No split disk read/write**:
  - *sysmon*: **Confirmed**. `iostat -d <dev> 1 2` reports combined `MB/s` only (`src/lib/disk-throughput.ts:34-62,94`, `README.md:19`), and only for the boot disk (`src/Disk/DiskMonitor.tsx:153,179`). Unused dead helper `getDiskActivitySummary` exists in `src/lib/disk-info.ts:132`.
  - *lemni*: **Confirmed**. Zero disk metrics (`src/show-information.tsx:24`).
- **No charts or time-series history**:
  - *sysmon*: **Confirmed**. Point-in-time numbers + static 10-char text bar `▓░` only (`src/lib/usage-bar.ts:2-6`).
  - *lemni*: **Partially refuted** — has an SVG bar chart (`buildFullSvg`, `src/show-information.tsx:108-202`), **confirmed** no time-series history (overwrites every 2s, `line 42`).
- **No remote machines / SSH / agents**: **Confirmed** in both (local-only `execf`/`os.*` in `sysmon`; local `systeminformation`/`exec` in `lemni`).
- **No alerts / threshold notifications**: **Confirmed** in both (`sysmon` only has passive tag colors in `src/components/MetadataLabel.tsx:40-54`, `src/Temperature/TemperatureUtils.ts:98-104`).
- **Wrong / stale / broken numbers**:
  - *sysmon*: **Confirmed**:
    1. Menu-bar BG `cpu` pin initializes `previousCpuIdle` at module load in a short-lived worker and samples ms later (`src/menubar/collect-snapshot.ts:23-31,42-58`), yielding a tiny-window CPU reading rather than a 250ms/10s sample.
    2. Menu-bar `network` starts `previousNetworkProcesses = {}` and skips unseen keys (`src/menubar/collect-snapshot.ts:25,85-90`), so the first open-menu render always reports `0 B/s` until the 2s `useInterval` fires.
    3. Menu-bar `memory`, `temperature`, `network`, `battery` **never refresh in background** (`src/menubar/collect-snapshot.ts:194-219`), and `writeMenuBarSnapshot` aborts writes if no field is `"fresh"` (`src/menubar/snapshot-cache.ts:193`), leaving pinned memory/temp/network/battery frozen until clicked.
    4. Menu-bar `macOS` row (`src/menubar-system-monitor.tsx:158`) prints literal `"undefined"` when `osInfo` is unset (`` `${data?.osInfo?.release}` `` is truthy).
    5. Menu-bar `temperature` pin (`src/menubar-system-monitor.tsx:118-120`) shows `"N/A"` if `sensorAvailable` is true but `cpuAverage <= 0` (e.g., no `die` sensors).
    6. `PowerMonitor` formats `smartBattery.TimeRemaining` without checking for macOS's `65535` sentinel (`1092:15`) or `undefined` (`0NaN:aN`) (`src/Power/PowerUtils.ts:94`, `src/Power/PowerMonitor.tsx:157`, `src/utils.ts:48-50`).
    7. Desktop Macs without a battery hit `plist.parse("")[0]` throw in `getBatteryData()` when called by menu bar (`src/Power/PowerUtils.ts:63`, `src/menubar/collect-snapshot.ts:103`), leaving menu-bar Power stuck on `"Loading…"`.
    8. `formatTags` uses `.replace()` instead of `.replaceAll()` for `<VALUE>`, `<TOTAL>`, `<PERCENT>`, `<UP>`, `<DOWN>` (`src/menubar-system-monitor.tsx:108-110,241-243`); `/` is hardcoded `"Macintosh HD"` (`src/lib/disk-info.ts:64`, `src/menubar/collect-snapshot.ts:72`).
  - *lemni*: **Confirmed**: `memUsed = (mem.active / mem.total) * 100` (`src/show-information.tsx:29`) omits macOS wired/compressed memory (`UNVERIFIED` exact `si.mem()` internals since `node_modules` absent).
- **Blocking / heavy calls & concurrency**:
  - *sysmon*: **Confirmed**: `MemoryMonitor` spawns **7 subprocesses/s** (`src/lib/memory-stats.ts:39-45`, `src/Memory/MemoryMonitor.tsx:61-65`); `iostat -d <dev> 1 2` blocks >=1s (`src/lib/disk-throughput.ts:94`); `nettop -P -L 1` blocks for seconds (`src/Network/NetworkMonitor.tsx:32,37`); `SPStorageDataType` runs every 45s on boot disk (`src/lib/disk-info.ts:117`, `src/Disk/DiskMonitor.tsx:58,65-72`); `pmset -g log` streams 5000 tail lines (`src/Power/PowerUtils.ts:105`); Activity Monitor AppleScript loops `repeat until exists ... delay 0.1` (`src/utils.ts:67-69`); `os-utils` is still imported (`src/Cpu/CpuMonitor.tsx:1`, `src/Cpu/CpuUtils.ts:1`) despite `CHANGELOG.md:66`.
  - *lemni*: **Confirmed**: `setInterval(load, 2000)` (`src/show-information.tsx:55`) has **no overlap guard**; `killProcess` uses shell `exec()` (`lines 94-95`) with no confirmation prompt.
- **Other missing features**: *sysmon* cannot kill/signal/inspect/filter processes (`ActionsProps.processes` is passed at `src/Cpu/CpuMonitor.tsx:88`, `src/Memory/MemoryMonitor.tsx:83` and ignored at `src/components/Actions.tsx:16`), has no per-interface network stats (Wi-Fi/IP/link), no wattage/voltage/amperage, no °F unit option. *lemni* lacks disk, network, power, temp, fan, search, memory-sort, and tests.

---

## 6. CHANGELOG Bug Lessons to Avoid

- **lemni** (`CHANGELOG.md:1-3`): Only `[Initial Version] - 2026-01-09` (no bug history).
- **sysmon** (`CHANGELOG.md:1-189`):
  - **Zombie processes & shell overhead** (`lines 63-78`): `exec()` + `systeminformation`/`os-utils` + unguarded polling spawned zombies → use shell-free `execFile`/`spawn`, timeouts, overlap guards/leases, and active-tab-only polling.
  - **Background menu-bar churn** (`lines 30-37`): `nettop` & `temperature-reader` every 10s burned CPU → keep BG refresh process-free, use cross-process lease + validated bounded cache.
  - **`pmset -g log` buffer overflow** (`line 72`): `execFile` `maxBuffer` exceeded on large power logs → stream & tail (`execTail`).
  - **Narrow PIDs dropped & >9 GB RAM parsing** (`lines 60,145`): `ps` right-aligns PIDs with leading spaces and large RSS shifts columns → `.trim()` before regex (`src/lib/process-list.ts:33-34`).
  - **Unit rollover (`1024 KB/s` instead of `1 MB/s`)** (`lines 7-9`): Check `value >= 1024` after `.toFixed()` (`src/utils.ts:17-21`).
  - **Fabricated `0 MB/s` & erroring fanless Macs** (`lines 42,48`): Distinguish `"Collecting sample…"` from `0`, and `"Not available on this Mac"` from helper failure.
  - **Intel battery & newer macOS `AppleRawMaxCapacity` removal** (`line 137`, `src/Power/PowerUtils.ts:44-48`): Fallback chain `AppleRawMaxCapacity ?? NominalChargeCapacity ?? FullChargeCapacity`.
  - **AppleScript race & stale tab baselines** (`lines 54,121`): Wait for window before UI scripting; reset delta baselines on tab switch.

---

## 7. NPM Dependencies & Node APIs (JSC Host Compatibility)

- **`sysmon` runtime deps** (`package.json:102-109`): `@raycast/api` (`^2.16.1`), `@raycast/utils` (`^2.2.2`), `os-utils` (`0.0.14` — imported in `CpuMonitor.tsx:1`, `CpuUtils.ts:1`), `plist` (`^3.1.0` — transitive runtime deps `@xmldom/xmldom`, `base64-js`, `xmlbuilder` per `package-lock.json:4354-4358`), `systeminformation` (`^5.22.7` — unused in `src/`), `usehooks-ts` (`^3.1.0`).
- **`lemni` runtime deps** (`package.json:25-29`): `@raycast/api` (`^1.103.2`), `@raycast/utils` (`^1.17.0`), `systeminformation` (`^5.27.11`, locked `5.33.23` in `package-lock.json:2907`).
- **Node APIs directly imported in `src/`**:
  - **sysmon**:
    - `fs/promises`: `statfs` (`src/menubar/collect-snapshot.ts:2`), `access`, `mkdir`, `readFile`, `rename`, `rm`, `stat`, `writeFile` (`src/menubar/collection-lease.ts:2`), `access` (`src/Fan/FanUtils.ts:1`).
    - `os` / `node:os`: `cpus` (`src/Cpu/CpuMonitor.tsx:3`, `src/lib/cpu-cores.ts:1`, `src/lib/cpu-stats.ts:1`, `src/menubar/collect-snapshot.ts:3`, `src/tools/get-system-status.ts:1`, `src/widgets/resources.tsx:4`), `loadavg` (`src/Cpu/CpuMonitor.tsx:3`), `hostname` (`src/SystemInfo/SystemInfo.tsx:4`, `src/lib/system-report.ts:1`).
    - `child_process`: `execFile` (`src/lib/exec.ts:1`, `src/Temperature/TemperatureUtils.ts:1`, `src/Fan/FanUtils.ts:2`), `spawn` (`src/lib/exec.ts:1`).
    - `crypto`: `randomUUID` (`src/menubar/collection-lease.ts:1`).
    - `path` (`src/menubar/collection-lease.ts:3`, `load-snapshot.ts:2`, `FanUtils.ts:4`, `TemperatureUtils.ts:3`), `util.promisify` (`src/lib/exec.ts:2`), `node:timers/promises.setTimeout` (`src/tools/get-system-status.ts:2`, `src/widgets/resources.tsx:5`), global `Buffer` (`src/lib/model-year.ts:13`, `src/menubar/snapshot-cache.ts:142`).
  - **lemni**: `child_process.exec` (`src/show-information.tsx:4`).
- **Internal Node APIs of npm packages**:
  - `systeminformation` & `os-utils`: `node_modules` is absent in both repos, so exact internal `require()`/`import` lists are **UNVERIFIED** from repo files alone; `sysmon`'s `CHANGELOG.md:66` confirms both spawn child processes internally (`child_process`), and `lemni`'s `README.md:55` requires Node `>=18`.
  - `plist` / `usehooks-ts`: **UNVERIFIED** internal Node APIs (no `node_modules` in repo); `plist` depends on `@xmldom/xmldom`, `base64-js`, `xmlbuilder` (`sysmon/package-lock.json:4354-4358`).
  - **JSC host takeaway**: Both extensions depend heavily on `child_process` (`execFile`/`spawn`/`exec`), `os` (`cpus`/`loadavg`/`hostname`), and `fs/promises` (`statfs`, atomic `mkdir`/`writeFile(wx)`/`rename`), which require Node shims or native Swift/JSC bridges.
