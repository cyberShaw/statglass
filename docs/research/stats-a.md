# Stats (exelban) Module Inventory: CPU, GPU, RAM, Disk

Repo root: `<scratchpad>`.

## 1. Shared Primitives (`Kit/` & `SMC/`)

- **Notifications**: `Kit/module/notifications.swift:51-74` (`NotificationsWrapper.checkDouble` fires after `consecutive = 2` samples `>= threshold`, or `<= threshold` when `less: true`; clears notification once back in bounds).
- **Process table UI**: `Kit/process.swift:22-390` (`ProcessesView` / `ProcessView`: name, app icon, optional PID at `Kit/process.swift:204-210`, optional usage bar at `Kit/process.swift:211-218`, click-to-lock + `kill -9 <pid>` at `Kit/process.swift:384-389`).
- **Menu-bar widgets**: `Kit/module/widget.swift:14-31` defines `label` (`Kit/Widgets/Label.swift:14-59`), `mini` (`Kit/Widgets/Mini.swift:14-260`), `line_chart` (`Kit/Widgets/LineChart.swift:14`), `bar_chart` (`Kit/Widgets/BarChart.swift:14`), `pie_chart` (`Kit/Widgets/PieChart.swift:14-141`), `network_chart` (`Kit/Widgets/NetworkChart.swift:14`), `speed` (`Kit/Widgets/Speed.swift:14`), `memory` (`Kit/Widgets/Memory.swift:14-205`), `tachometer` (`Kit/Widgets/Tachometer.swift:14-123`), `state` (`Kit/Widgets/Dot.swift:14-69`), `text` (`Kit/Widgets/Text.swift:14-101`), `icon` (`Kit/Widgets/Icon.swift:14-104`).
- **SystemKit (`Kit/plugins/SystemKit.swift`)**:
  - Device/OS: `IOPlatformExpertDevice` `"model"` & `kIOPlatformSerialNumberKey` (`Kit/plugins/SystemKit.swift:299-314`), `sysctl` `CTL_HW`/`HW_MODEL` (`Kit/plugins/SystemKit.swift:281-297`), `CTL_KERN`/`KERN_BOOTTIME` (`Kit/plugins/SystemKit.swift:316-328`), fallback `system_profiler SPHardwareDataType -json` (`Kit/plugins/SystemKit.swift:775-800`).
  - CPU static: `sysctlbyname("machdep.cpu.brand_string")` (`Kit/plugins/SystemKit.swift:333-345`); `host_info(HOST_BASIC_INFO)` physical/logical cores (`Kit/plugins/SystemKit.swift:349-366`); IOKit `AppleARMPE` children (`cpu\d` `"cluster-type"` E/M/P, `"cpus"` `"e-core-count"`/`"m-core-count"`/`"p-core-count"`, `Kit/plugins/SystemKit.swift:383-485`); IOKit `pmgr`/`pmgr-child` `"voltage-states1-sram"` (E), `"voltage-states22-sram"` (M/P on M5+), `"voltage-states5-sram"` (P, or S on M5+) parsed by `convertCFDataToArr` (`/1e6` M1–M3, `/1e3` M4+, `Kit/helpers.swift:726-746`, `Kit/plugins/SystemKit.swift:524-571`).
  - GPU/RAM/Disk static: `system_profiler SPDisplaysDataType -json` (`Kit/plugins/SystemKit.swift:487-522`), `system_profiler SPMemoryDataType -json` (`Kit/plugins/SystemKit.swift:683-731`), `diskutil list -plist` & `diskutil info -plist /` (`Kit/plugins/SystemKit.swift:181-191,573-681`).

---

## 2. CPU Module

### UI Surfaces, Alerts & Widgets (`Modules/CPU/`)
- **Popup** (`Modules/CPU/popup.swift:211-394,454-555`): Donut `PieChartView` (System/User/Idle); Temperature; Frequency (GHz); Uptime; Usage history `LineChartView` (180 samples default, 60–600s, none/linear/square/cube/log/fixed scale) + per-logical-core `ColumnChartView` (E/P/S colors); Details (System%, User%, Idle%, x86_64-only Scheduler limit% & Speed limit%, arm64 E/P/S-cores%); Frequency section (All cores, arm64 E/P/S-cores in MHz); Average load (1m, 5m, 15m); Top processes. Popup settings (`Modules/CPU/popup.swift:559-632`): shortcut, 7 colors, chart history/scaling/fixed slider.
- **Portal** (`Modules/CPU/portal.swift:46-144`): `PieChartView`, Usage%, Idle%, E/P/S-cores%, per-core `ColumnChartView`.
- **Preview** (`Modules/CPU/preview.swift:88-345,468-542`): Summary card (PieChart, CPU brand, cluster counts, stacked BarChart, System/User/Idle%); 600s `LineChartView`; 2-col per-core `CoreView` bars; Average load (1m/5m/15m); Frequency (All + E/P/S MHz); Top processes with PID & bar.
- **Settings** (`Modules/CPU/settings.swift:16-128`): Update interval (1s), Top-process interval (1s), Top-process count (8); when `bar_chart` active: `Usage per core`, `Cluster grouping` (arm64), `Show hyper-threading cores`, `Split the value (System/User)`.
- **Notifications** (`Modules/CPU/notifications.swift:16-36,96-170`): `Total load` (75%), `System load` (75%), `User load` (75%), plus arm64 `Efficiency cores load` (75%), `Super cores load` (75%, when `sCores > 0`), `Performance cores load` (75%).
- **Widgets**: Menu-bar (`Modules/CPU/config.plist:13-90`, `Modules/CPU/main.swift:206-264`): `label`, `mini` (default), `line_chart`, `bar_chart` (total / per-core w/ optional `cluster` colors / Sys+User split / E+P+S clusters), `pie_chart`, `tachometer`, `icon`. macOS WidgetKit `CPUWidget` (`Modules/CPU/widget.swift:57-120`).

### Readers, Formulas & Stock CLI Feasibility
| Metric | Stats Implementation & Formula | Stock CLI (no sudo) vs Native Helper |
|---|---|---|
| Total / Sys / User / Idle | `host_statistics(HOST_CPU_LOAD_INFO)` (`Modules/CPU/readers.swift:105-125,163-179`): `total = user+sys+idle+nice` deltas; `sys = sys/total`, `user = user/total`, `idle = idle/total`, `totalUsage = sys + user`. | **Stock CLI partial**: `top -l 2 -n 0` reports aggregate User/Sys/Idle; **Helper** preferred for 1s Mach deltas. |
| Per-core & E/P/S split | `host_processor_info(PROCESSOR_CPU_LOAD_INFO)` (`Modules/CPU/readers.swift:45-82`): `(u+s+n)/(u+s+n+i)` per core (folds HT pairs `(c[2i]+c[2i+1])/2` unless `CPU_hyperhreading`); cluster mean by `AppleARMPE` core IDs (`Modules/CPU/readers.swift:127-156`). | **Native helper needed**: `powermetrics` requires `sudo`; no stock non-sudo CLI gives per-core or E/P/S split. |
| Core Frequencies (arm64) | `IOReport` (`CPU Stats` / `CPU Complex Performance States` & `CPU Core Performance States`), 4x125ms deltas (`Modules/CPU/bridge.h:19-30`, `Modules/CPU/readers.swift:327,371-444,459-546`): active-residency weighted mean over `pmgr` freq table, clamped to cluster min; overall `value` is core-count weighted mean. | **Native helper needed**: `IOReport` is private API; `powermetrics` requires `sudo`. |
| CPU Temperature | `SMC.shared.getValue` (`IOServiceOpen("AppleSMC")`, `SMC/smc.swift:172-218`): Intel keys `TC0D`/`TC0E`/`TC0F`/`TC0P`/`TC0H` (`<110`), else Apple Silicon mean across M1–M6 `Tp..`/`Te..`/`Tf..` keys (`10...120`, `Modules/CPU/readers.swift:258-312`). | **Native helper needed**: no stock non-sudo CLI exposes SMC temperatures. |
| Scheduler / Speed Limits | `/usr/bin/pmset -g therm` (`#if arch(x86_64)`, `Modules/CPU/main.swift:158-161`, `Modules/CPU/readers.swift:549-591`): parses digits on `Scheduler`, `CPUs`, `Speed` lines. | **Stock CLI**: `/usr/bin/pmset -g therm` (no sudo). |
| Load Average (1/5/15m) | `/usr/bin/uptime` every 15s, regex last 3 floats (`Modules/CPU/readers.swift:593-641`). | **Stock CLI**: `/usr/bin/uptime` or `sysctl -n vm.loadavg` (no sudo). |
| Top CPU Processes | `/bin/ps -Aceo pid,pcpu,comm -r` (`Modules/CPU/readers.swift:200-255`), `NSRunningApplication.localizedName` + Docker rename. | **Stock CLI**: `/bin/ps -Aceo pid,pcpu,comm -r` (no sudo). |

---

## 3. GPU Module

### UI Surfaces, Alerts & Widgets (`Modules/GPU/`)
- **Popup** (`Modules/GPU/popup.swift:95-217,247-273`): `PieChartView` (utilization), ANE utilization%, Memory usage, FPS; Usage history `LineChartView` + Memory usage history `LineChartView`; Top processes (arm64 only, `Modules/GPU/popup.swift:25-31`). Popup settings: keyboard shortcut only.
- **Portal** (`Modules/GPU/portal.swift:15-75`): `PieChartView`, Usage%, ANE%, FPS.
- **Preview** (`Modules/GPU/preview.swift:52-283`): Quick card (PieChart, GPU name, core count, BarChart, Memory/ANE/FPS); 4x 600-sample `LineChartView` (GPU%, Memory, ANE%, FPS); arm64 Top processes with PID & bar.
- **Settings** (`Modules/GPU/settings.swift:35-120`): Update interval (1s), arm64 top-process interval (1s) & count (8), x86_64 `Show GPU type` (mini widget prefix `i`/`d`/`eGPU`, `Modules/GPU/main.swift:208`), `GPU to show` (`Automatic` or model).
- **Notifications** (`Modules/GPU/notifications.swift:16-55`): `Usage` threshold only, default `75%`.
- **Widgets**: Menu-bar (`Modules/GPU/config.plist:11-89`, `Modules/GPU/main.swift:204-239`): `label`, `mini` (default), `line_chart`, `bar_chart`, `tachometer`, `text` (`$usage`, `$render`, `$tiler`, `$ane`, `$memory`, `$fps`), `icon`. macOS WidgetKit `GPUWidget` (Usage%, Renderer%, Tiler%, `Modules/GPU/widget.swift:57-120`).
- **GPU Temperature**: **Not implemented** in `Modules/GPU` (stale `$temperature` example in `Modules/GPU/settings.swift:21` is unhandled in `Modules/GPU/main.swift:221-229`).

### Readers, Formulas & Stock CLI Feasibility
| Metric | Stats Implementation & Formula | Stock CLI (no sudo) vs Native Helper |
|---|---|---|
| Util / Render / Tiler / VRAM | `fetchIOService(kIOAcceleratorClassName)` (`IOAccelerator`) + `IOPCIDevice` (`IOName=="display"`): `PerformanceStatistics` keys `"Device Utilization %"` ?? `"GPU Activity(%)"`, `"Renderer Utilization %"`, `"Tiler Utilization %"`, `"In use system memory"` (`Modules/GPU/reader.swift:103-214`); `AGCInfo["poweredOffByAGC"]`; `sysctl("iogpu.wired_limit_mb")`. | **Stock CLI**: `ioreg -r -d 1 -c IOAccelerator` + `sysctl -n iogpu.wired_limit_mb` (no sudo); helper faster/cleaner. |
| ANE Utilization (arm64) | `IOReport` group `"Energy Model"` channels starting with `"ANE"` (`Modules/GPU/bridge.h:20-29`, `Modules/GPU/reader.swift:289-352`): mJ/uJ/nJ/pJ -> Joules delta / elapsed seconds -> Watts, divided by hardcoded `maxANEPower` (M1=2W..M6=16W, `Modules/GPU/reader.swift:27-41`), clamped `0...1`. | **Native helper needed**: `IOReport` private API; `powermetrics` needs `sudo`. |
| FPS (arm64) | `IOReport` groups `DCP`, `DCP0`, `DCPEXT0..3` subgroup `"swap"` (`Modules/GPU/reader.swift:232-285`): `IOReportSimpleGetIntegerValue` delta / elapsed seconds. | **Native helper needed**: `IOReport` private API; no stock CLI equivalent. |
| GPU Temperature | Not present in `Modules/GPU` (UNVERIFIED if covered in `Modules/Sensors`, outside scope). | N/A in GPU module. |
| Top GPU Processes (arm64) | Child entries of `IOAccelerator` (`Modules/GPU/reader.swift:476-519`): parses `IOUserClientCreator` (`pid <pid>,...`) and sums `AppUsage[].accumulatedGPUTime` (ns); `usage = (delta_gpuTime / elapsed_ns) * 100`. | **Stock CLI**: `ioreg -r -c IOAccelerator` prints child clients & `AppUsage` without sudo; **Helper** strongly preferred for 1s diffing. |

---

## 4. RAM Module

### UI Surfaces, Alerts & Widgets (`Modules/RAM/`)
- **Popup** (`Modules/RAM/popup.swift:141-286,292-299,315-375`): `PieChartView` (App/Wired/Compressed/Free), Usage (bytes), Memory pressure (%), SWAP used; Usage history `LineChartView` (180 samples, scaling/color/history); Details (Used, stacked `BarChartView`, App, Wired, Compressed, Free, Pressure state); Top processes. Popup settings: shortcut, 5 colors, chart history/scaling/fixed slider.
- **Portal** (`Modules/RAM/portal.swift:15-98`): `PieChartView`, Used, Free, Swap, Pressure.
- **Preview** (`Modules/RAM/preview.swift:63-371`): Usage card (PieChart, Used/Free, BarChart, App/Wired/Compressed); 600s Usage LineChart; Pressure card (`GaugeChartView` + 600s LineChart); Swap card (`PieChartView` + 600s LineChart); Top processes with PID & bar.
- **Settings** (`Modules/RAM/settings.swift:48-131`): Update interval (1s), Top-process interval (1s), `Combined processes` (false), Top-process count (8); `bar_chart`-only `Split the value (App/Wired/Compressed)`; `text`-only template (`$mem.used/$mem.total ($pressure.value)`).
- **Notifications** (`Modules/RAM/notifications.swift:15-35,82-142`): `Usage` >= `75%`, `Free memory (less than)` <= `75%`, `Memory pressure` >= `warning`(2)/`critical`(4) (off/empty default), `Swap size` >= `1 GB` (1–1024 B..TB).
- **Widgets**: Menu-bar (`Modules/RAM/config.plist:11-121`, `Modules/RAM/main.swift:163-249`): `label`, `mini` (default), `line_chart`, `bar_chart` (usage w/ 0.8/0.95 zones or App/Wired/Compressed split), `pie_chart`, `memory` (F:/U:), `tachometer`, `text` (`$mem.*`, `$swap.*`, `$pressure.*`), `state` (`DotWidget` pressure color), `icon`. macOS WidgetKit `RAMWidget` (Used, Free, Pressure level, `Modules/RAM/widget.swift:74-139`).

### Readers, Formulas & Stock CLI Feasibility
| Metric | Stats Implementation & Formula | Stock CLI (no sudo) vs Native Helper |
|---|---|---|
| Total / Used / Free / App / Wired / Compressed / Cache | `host_info(HOST_BASIC_INFO).max_mem` (`Modules/RAM/readers.swift:19-30`); `host_statistics64(HOST_VM_INFO64)` * `vm_page_size` (`Modules/RAM/readers.swift:38-59,94-95`): `used = active + inactive + speculative + wired + compressed - purgeable - external`; `free = total - used`; `app = used - wired - compressed`; `cache = purgeable + external`; `usage = (total - free)/total` (`Modules/RAM/main.swift:35`). Also `swapins`, `swapouts`. | **Stock CLI**: `sysctl -n hw.memsize` + `vm_stat` outputs page size & all 9 counters (no sudo). |
| Memory Pressure | `sysctlbyname("kern.memorystatus_vm_pressure_level")` -> `1=normal`, `2=warning`, `4=critical` (`Modules/RAM/readers.swift:61-70`); `pressure.percentage = 100 - Int(sysctlbyname("kern.memorystatus_level"))` if in `0...100` (`Modules/RAM/readers.swift:72-78`). | **Stock CLI**: `sysctl -n kern.memorystatus_vm_pressure_level` & `sysctl -n kern.memorystatus_level` (no sudo). |
| Swap | `sysctlbyname("vm.swapusage")` (`xsw_usage`: `xsu_total`, `xsu_used`, `xsu_avail`, `Modules/RAM/readers.swift:80-82,97-101`). | **Stock CLI**: `sysctl -n vm.swapusage` (no sudo). |
| Top RAM Processes | `/usr/bin/top -l 1 -o mem [-n N] -stats pid,command,mem` (`Modules/RAM/readers.swift:138-176`); `combinedProcesses` groups by `dlsym("responsibility_get_pid_responsible_for_pid")` (`Modules/RAM/readers.swift:183-236`). | **Stock CLI** for flat `top`; **Native helper needed** for exact `responsibility_get_pid_responsible_for_pid` grouping. |

---

## 5. Disk Module

### UI Surfaces, Alerts & Widgets (`Modules/Disk/`)
- **Popup** (`Modules/Disk/popup.swift:120-319,389-514,516-1084`): Dashboard (PieChart, Free, Used, Write speed, Read speed for main disk); Usage history `NetworkChartView` (180s R/W); Collapsible Details for main disk (Total read, Total written, Temp, Health%; expanded: File system, Connection type, SMART Total read/written, Power cycles, Power on hours, Critical warning, Available spare); Secondary `DiskView` cards (clickable name opens Finder, 30s R/W `NetworkChartView`, capacity `BarChartView`, clickable Free/Used `LegendView`, same collapsible `DetailsView`); Top processes (Read/Write speed). Popup settings: shortcut, Main/Write/Read colors, Chart history, Reverse order, per-drive popup visibility toggles.
- **Portal** (`Modules/Disk/portal.swift:15-161`): `PieChartView`, Name, Used, Free, Write/Read speed, 120-sample `NetworkChartView`.
- **Preview** (`Modules/Disk/preview.swift:92-784`): Usage card (PieChart, name/open, R/W dots, FS+size, BarChart, Used/Free); All disks grid (name, Free/Used bar, FS, Eject button); 600s Read/Write `NetworkChartView`; Details (R/W speed, Total R/W, Model, Connection type, BSD name, Encrypted, Writable); SMART (Total R/W, Temp, Health, Power cycles, Power on hours, Critical warning, Available spare, Unsafe shutdowns, Media errors); Top processes (PID, Read, Write).
- **Settings** (`Modules/Disk/settings.swift:35-155`): Update interval (10s; forced to 1s if `network_chart` active, `Modules/Disk/main.swift:393-395`), Top-process count (5), Disk to show, Show removable disks (false), `speed`-only Base (byte/bit) & Units (auto/KB..TB), SMART toggle (true), SMART interval (30s), ATA SMART toggle (false), `text`-only template (`$capacity.free/$capacity.total`).
- **Notifications** (`Modules/Disk/notifications.swift:16-54`): Disk utilization (`percentage`) threshold only, default `80%`.
- **Widgets**: Menu-bar (`Modules/Disk/config.plist:11-142`, `Modules/Disk/main.swift:318-399`): `label`, `mini` (default), `bar_chart`, `pie_chart`, `memory` (F:/U:), `speed` (R/W), `network_chart` (R/W), `text` (`$capacity.*`, `$percentage.*`), `icon`. macOS WidgetKit `DiskWidget` (Used/Free, `Modules/Disk/widget.swift:57-118`).

### Readers, Formulas & Stock CLI Feasibility
| Metric | Stats Implementation & Formula | Stock CLI (no sudo) vs Native Helper |
|---|---|---|
| Drive Discovery & Capacity | `FileManager.mountedVolumeURLs` + DiskArbitration (`DADiskCreateFromVolumePath`, `DADiskCopyDescription`, skipping `"Recovery"` and removable unless enabled, `Modules/Disk/readers.swift:58-120,339-415`); `statfs()` (`total = f_blocks*f_bsize`, `avail = f_bavail*f_bsize`) + APFS `CSDiskSpaceGetRecoveryEstimate` (60s cache) -> `free = avail + purgeable`, fallback `FileManager` + `volumeAvailableCapacityForImportantUsageKey` (`Modules/Disk/readers.swift:123-170`). | **Stock CLI partial**: `df -k` + `diskutil info -plist` give `statfs` & metadata (no sudo); **Helper needed** for `CSDiskSpaceGetRecoveryEstimate` / `volumeAvailableCapacityForImportantUsageKey` purgeable space. |
| Read/Write Split per Disk | Per volume: `DADiskCopyIOMedia` -> `getDeviceIOParent` finds ancestor `IOBlockStorageDriver` (`Modules/Disk/readers.swift:239-325`); reads `Statistics` (`kIOBlockStorageDriverStatisticsKey`) `"Bytes (Read)"` / `"Bytes (Write)"`, rate = `delta_bytes / elapsed_ns_s` (`Modules/Disk/readers.swift:252-284`). | **Stock CLI**: `ioreg -rc IOBlockStorageDriver -w 0` exposes `Statistics` (and `iostat -d` gives MB/s) without sudo; **Helper** needed for accurate volume->driver mapping. |
| SMART Health | `IOBSDNameMatching` -> parent `IOBlockStorageDevice` (`Modules/Disk/readers.swift:595-615`). **NVMe** (`"NVMe SMART Capable"`): `kIONVMeSMARTUserClientTypeID` `SMARTReadData` (`Modules/Disk/header.h:16-50`) -> Temp `K-273`, `life = 100 - percent_used`, `data_units_read/written * 512000`, `power_cycles`, `power_on_hours`, `critical_warning` bitmask (`Modules/Disk/main.swift:37-45`), `avail_spare`, `spare_thresh`, `unsafe_shutdowns`, `media_errors` (`Modules/Disk/readers.swift:617-679`). **ATA** (opt-in `"SMART Capable"`): `kIOATASMARTUserClientTypeID` `SMARTReadData` + Log `0x04` (`Modules/Disk/readers.swift:681-823`). | **Native helper needed**: `diskutil info` only gives Verified/Failing; stock macOS has no CLI for NVMe/ATA SMART attributes/wear/temp (no sudo needed for IOKit SMART reads). |
| Per-Process Disk I/O | `/bin/ps -Aceo pid,comm -r` then `proc_pid_rusage(pid, RUSAGE_INFO_CURRENT)` -> deltas of `ri_diskio_bytesread` & `ri_diskio_byteswritten` (`Modules/Disk/header.h:12`, `Modules/Disk/readers.swift:441-493`), sorted by `max(r,w)` then `min(r,w)`. | **Native helper needed**: `fs_usage`/`iotop` require `sudo`; `proc_pid_rusage` requires native helper (only readable for own-UID processes without root). |
