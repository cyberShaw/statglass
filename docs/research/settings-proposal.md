# Settings and Widget Settings Proposal

A reorganisation of Statglass's preferences and the settings design for the Raycast **Live Stats** widget. No code was changed; this is a design spec for review before editing `package.json` and the readers in `src/`.

**Preference count:** 32 total today (23 extension, 9 command) -> **35 total proposed (14 extension, 21 command)**. Extension-level settings drop from **23 to 14**, even after adding 8 widget figure toggles.

---

## 1. Problems with the current settings

### Order and length
- **Extension settings have 23 items in one list.** Thirteen of them are `Dashboard Rows` (`pane-cpu` through `pane-history`) stacked at the bottom, so more than half the screen is a wall of checkboxes that default to on.
- **Rare tweaks sit near the top.** `Rows in Each List` (`listRows`), `Processes Start Sorted By` (`firstSort`), `Public IP Address` (`publicIp`), and `Ping Host` (`pingHost`) appear in slots 3 to 6, ahead of `CPU/Memory/Disk/Temperature Is High At`.

### Grouping and scope
- **Command-only settings leak into Extension settings.**
  - `Processes Start Sorted By` (`firstSort`) is read only by **Processes**.
  - `Rows in Each List` (`listRows`), `Public IP Address` (`publicIp`), `Ping Host` (`pingHost`), and all 13 `Dashboard Rows` (`pane-cpu` through `pane-history`) are read only by **Dashboard**.
- **Shared limits and widget choices need Extension scope.** `Temperature Unit` (`temperatureUnit`), `CPU/Memory/Disk/Temperature Is High At`, and the new Live Stats widget checkboxes are read across commands and widgets, so they are the ones that belong at Extension level.

### Names, copy, and defaults
- **`Chart Motion` (`motion`) leaks internal jargon.** Its description names `"Tinycast"`, which Raycast Store users have never heard of.
- **Threshold titles are wordy.** `CPU Is High At`, `Memory Is High At`, `Disk Is High At`, and `Temperature Is High At` repeat `"Is … At"`. Removing `"Is"` (`CPU High At`, `Memory High At`, `Disk High At`, `Temperature High At`) keeps the exact grammar (`Memory High At: When the Mac Says So`) and trims label width.
- **`Rows in Each List` (`listRows`) is ambiguous.** Outside Dashboard, `"Each List"` could mean Machines or Processes, neither of which uses it.
- **`Ping Host` (`pingHost`) uses `"Host"`.** `PRODUCT.md` avoids `"host"` (`"machine"` for SSH targets). For an internet address like `1.1.1.1`, `Address to Ping` is clearer.
- **`Processes Start Sorted By` (`firstSort`) is redundant once scoped.** Inside Processes preferences, `Start Sorted By` says the same thing in three words.
- **Checkbox groups repeat filler descriptions.**
  - All 13 `Dashboard Rows` checkboxes repeat `"Show the … row in the Dashboard."`
  - All 6 `Tell Me When` checkboxes (`alert-cpu` through `alert-machine`) repeat `"Send a notification for this."`
  - `Sound` (`sound`) says `"Off by default."`, which restates the checkbox instead of naming what it plays (`Glass`).
  - `Remote Machines` (`remote`, `"Check them too"`) does not mention that turning it off also stops remote **History** and **Machines** / **Live Stats** widget updates.
- **Defaults are mostly right.** `Balanced` motion, `Celsius`, `5` rows, `CPU` sort, `Public IP Address` off (`"Do Not Show"`), `1.1.1.1`, `85% / When the Mac Says So / 90% / 95 °C`, and `Sound` off are all sensible defaults.

### What few people change
- **Five core Dashboard row toggles (`pane-cpu`, `pane-memory`, `pane-disk`, `pane-network`, `pane-system`).** Few people install a system monitor to hide CPU, Memory, Disk, Network, or System. Removing those 5 keeps the essential rows always visible alongside Overview, leaving only the 8 optional rows (`GPU`, `Ping`, `Power`, `Bluetooth`, `Sensors`, `Ports`, `Services`, `History`).
- **`Rows in Each List` (`listRows`) and `Ping Host` (`pingHost`).** Most users leave `5` and `1.1.1.1` untouched; moving them into Dashboard command preferences keeps them available without crowding Extension settings.

---

## 2. Proposed order and grouping

### Summary of moves and removals

| Preference (`name`) | Change | Read today by (file and function) | Target |
|---|---|---|---|
| `motion`, `temperatureUnit` | Keep at Extension level; tighten descriptions | `src/ui/prefs.ts` (`readPrefs`), `src/ui/use-machine.ts` (`useMachine`), `src/check-problems.ts` (`CheckProblems`), `src/widgets/machine-status.tsx` (`readRows`) | Extension |
| `cpuHigh`, `memoryHigh`, `diskHigh`, `temperatureHigh` | Keep at Extension level; drop `"Is"` from titles | `src/alerts/limits.ts` (`limitsFrom`), via `src/ui/prefs.ts` (`readPrefs`), read in `useMachine`, `CheckProblems`, `readRows`, `LiveStats` | Extension |
| `widget-cpu`, `widget-memory`, `widget-gpu`, `widget-rx`, `widget-tx`, `widget-temperature`, `widget-disk`, `widget-battery` | **New** grouped checkboxes (Raycast widget has no own settings) | Will be read by `src/widgets/live-stats.tsx` (`LiveStats`) via `readPrefs()` | Extension |
| `listRows` | Move to `dashboard` command; rename title to `Detail List Rows` | `src/ui/prefs.ts` (`readPrefs`) -> `src/ui/use-machine.ts` (`useMachine`) -> `src/core/panes.ts` (`paneDetails`, only called by `Dashboard` via `PaneDetail` and `paneText`) | `dashboard` |
| `publicIp` | Move to `dashboard` command | `src/ui/prefs.ts` (`readPrefs`) -> `src/dashboard.tsx` (`Dashboard`, passed to `usePublicIp`) | `dashboard` |
| `pingHost` | Move to `dashboard` command; rename title to `Address to Ping` | `src/ui/prefs.ts` (`readPrefs`) -> `src/dashboard.tsx` (`Dashboard`, passed to `usePings`) | `dashboard` |
| `pane-gpu`, `pane-ping`, `pane-power`, `pane-bluetooth`, `pane-sensors`, `pane-ports`, `pane-services`, `pane-history` | Move to `dashboard` command under `Optional Rows` | `src/ui/prefs.ts` (`readPrefs`) -> `src/dashboard.tsx` (`Dashboard`, lines 183 and 313) | `dashboard` |
| `pane-cpu`, `pane-memory`, `pane-disk`, `pane-network`, `pane-system` | **Remove** (always shown in Dashboard alongside `overview`) | `src/ui/prefs.ts` (`readPrefs`) -> `src/dashboard.tsx` (`Dashboard`, `shows`) | Removed |
| `firstSort` | Move to `processes` command; rename title to `Start Sorted By` | `src/ui/prefs.ts` (`readPrefs`) -> `src/processes.tsx` (`Processes`) | `processes` |
| `clockFormat` | Keep in `world-clock` command | `src/world-clock.tsx` (`readStyle`) | `world-clock` |
| `alert-*` (6), `remote`, `sound` | Keep in `check-problems` command; sharpen descriptions | `src/check-problems.ts` (`CheckProblems`) | `check-problems` |
| *(Live Stats machine choice)* | Handled by **in-app Dashboard action** (`LocalStorage`), not a manifest preference | `src/widgets/live-stats.tsx` (`LiveStats`, currently hardcoded `"local"`) | In-app action |

> **Implementation note for `src/ui/prefs.ts` and `src/ui/use-machine.ts`:** Split `readPrefs()` so Extension settings (`motion`, `unit`, `limits`, `widgetMetrics`) stay shared, while `Dashboard` passes `rows` into `useMachine` (or reads `listRows`, `publicIp`, `pingHost`, and `panes` via a `readDashboardPrefs()` helper). `Processes` reads `firstSort` via `readProcessPrefs()`. That keeps `useMachine` independent of command-only preferences when called from `Machines` or `LiveStats`.

---

### Exact `package.json` specification

#### A. Extension-level preferences (14 items)

1. **`motion`** (`dropdown`)
   - `title`: `"Chart Motion"`
   - `description`: `"Balanced glides charts with low CPU use. Smooth doubles the frame rate on AC power and falls back to Balanced on battery."`
   - `default`: `"balanced"`
   - `data`: `[{ title: "Balanced", value: "balanced" }, { title: "Smooth", value: "smooth" }, { title: "Off", value: "off" }]`

2. **`temperatureUnit`** (`dropdown`)
   - `title`: `"Temperature Unit"`
   - `description`: `"Used across the Dashboard, History, and alerts."`
   - `default`: `"c"`
   - `data`: `[{ title: "Celsius", value: "c" }, { title: "Fahrenheit", value: "f" }]`

3. **`cpuHigh`** (`dropdown`)
   - `title`: `"CPU High At"`
   - `description`: `"Sustained for 30 seconds or more. Short bursts do not count."`
   - `default`: `"85"`
   - `data`: `"60%"` (`"60"`), `"70%"` (`"70"`), `"80%"` (`"80"`), `"85%"` (`"85"`), `"90%"` (`"90"`), `"95%"` (`"95"`)

4. **`memoryHigh`** (`dropdown`)
   - `title`: `"Memory High At"`
   - `description`: `"Macs report memory pressure directly. Linux machines use 90% when set to automatic."`
   - `default`: `"auto"`
   - `data`: `"When the Mac Says So"` (`"auto"`), `"70%"`..`"95%"`

5. **`diskHigh`** (`dropdown`)
   - `title`: `"Disk High At"`
   - `description`: `"Disks with more than 100 GB free count as less urgent."`
   - `default`: `"90"`
   - `data`: `"70%"`..`"95%"`

6. **`temperatureHigh`** (`dropdown`)
   - `title`: `"Temperature High At"`
   - `description`: `"Hottest CPU sensor, sustained for 30 seconds or more."`
   - `default`: `"95"`
   - `data`: `"75 °C (167 °F)"` (`"75"`) through `"100 °C (212 °F)"` (`"100"`)

7–14. **Grouped checkboxes — `Live Stats Widget`** (first carries `"title": "Live Stats Widget"`; all `type: "checkbox"`, `required: false`)

| # | `name` | `title` | `label` | `description` | `default` |
|---|---|---|---|---|---|
| 7 | `widget-cpu` | `"Live Stats Widget"` | `"CPU"` | `"Figures shown in Raycast's Live Stats widget."` | `true` |
| 8 | `widget-memory` | *(omitted)* | `"Memory"` | `"Memory usage over the last hour."` | `true` |
| 9 | `widget-gpu` | *(omitted)* | `"GPU"` | `"Hidden automatically on machines without a readable GPU."` | `true` |
| 10 | `widget-rx` | *(omitted)* | `"Download"` | `"Network receive speed."` | `true` |
| 11 | `widget-tx` | *(omitted)* | `"Upload"` | `"Network send speed."` | `false` |
| 12 | `widget-temperature` | *(omitted)* | `"Temperature"` | `"Hottest CPU sensor."` | `false` |
| 13 | `widget-disk` | *(omitted)* | `"Disk"` | `"Fullness of the main disk."` | `false` |
| 14 | `widget-battery` | *(omitted)* | `"Battery"` | `"Hidden automatically on machines without a battery."` | `false` |

---

#### B. Command-level preferences (21 items)

##### Command: `dashboard` (11 items)

1. **`listRows`** (`dropdown`)
   - `title`: `"Detail List Rows"`
   - `description`: `"How many apps or processes appear below each Dashboard card."`
   - `default`: `"5"`
   - `data`: `"3"`, `"5"`, `"8"`, `"12"`, `"20"`

2. **`publicIp`** (`dropdown`)
   - `title`: `"Public IP Address"`
   - `description`: `"Shown in the Network row. The chosen service sees only this Mac's address, at most every 15 minutes while Network is open."`
   - `default`: `"off"`
   - `data`: `"Do Not Show"` (`"off"`), `"Ask Cloudflare (cloudflare.com)"` (`"cloudflare"`), `"Ask ipify (ipify.org)"` (`"ipify"`)

3. **`pingHost`** (`textfield`)
   - `title`: `"Address to Ping"`
   - `description`: `"Domain name or IPv4 address pinged once a second while the Ping row is open. 1.1.1.1 is Cloudflare."`
   - `default`: `"1.1.1.1"`
   - `placeholder`: `"1.1.1.1"`

4–11. **Grouped checkboxes — `Optional Rows`** (in Dashboard list order; first carries `"title": "Optional Rows"`)

| # | `name` | `title` | `label` | `description` | `default` |
|---|---|---|---|---|---|
| 4 | `pane-gpu` | `"Optional Rows"` | `"GPU"` | `"Show the GPU row."` | `true` |
| 5 | `pane-ping` | *(omitted)* | `"Ping"` | `"This Mac only. Pings the router, internet, and saved machines."` | `true` |
| 6 | `pane-power` | *(omitted)* | `"Power"` | `"Show battery, charger, watts, and energy impact."` | `true` |
| 7 | `pane-bluetooth` | *(omitted)* | `"Bluetooth"` | `"This Mac only. Battery levels for connected devices."` | `true` |
| 8 | `pane-sensors` | *(omitted)* | `"Sensors"` | `"Show temperature sensors and fan speeds."` | `true` |
| 9 | `pane-ports` | *(omitted)* | `"Ports"` | `"Show listening TCP and UDP ports and their owners."` | `true` |
| 10 | `pane-services` | *(omitted)* | `"Services"` | `"Show failed launchd or systemd services."` | `true` |
| 11 | `pane-history` | *(omitted)* | `"History"` | `"Charts and alerts recorded by Check for Problems."` | `true` |

##### Command: `processes` (1 item)

1. **`firstSort`** (`dropdown`)
   - `title`: `"Start Sorted By"`
   - `description`: `"Used when opening Processes directly. Opening from a Dashboard row uses that row's metric."`
   - `default`: `"cpu"`
   - `data`: `"CPU"` (`"cpu"`), `"Memory"` (`"memory"`), `"GPU"` (`"gpu"`), `"Disk"` (`"disk"`)

##### Command: `world-clock` (1 item — unchanged structure)

1. **`clockFormat`** (`dropdown`)
   - `title`: `"Time Format"`
   - `description`: `"How times are written."`
   - `default`: `"12"`
   - `data`: `"5:30 PM"` (`"12"`), `"17:30"` (`"24"`)

##### Command: `check-problems` (8 items — same structure, tighter descriptions)

| # | `name` | `title` | `label` | `description` | `default` |
|---|---|---|---|---|---|
| 1 | `alert-cpu` | `"Tell Me When"` | `"CPU stays busy"` | `"Alerts after 2 to 3 high checks in a row."` | `true` |
| 2 | `alert-memory` | *(omitted)* | `"Memory is short"` | `"Alerts on sustained memory pressure or high use."` | `true` |
| 3 | `alert-disk` | *(omitted)* | `"A disk is almost full or failing"` | `"Alerts on low free space or drive health errors."` | `true` |
| 4 | `alert-temperature` | *(omitted)* | `"It runs hot"` | `"Alerts after 2 to 3 hot checks in a row."` | `true` |
| 5 | `alert-battery` | *(omitted)* | `"The battery is low"` | `"Alerts at 20% or below while unplugged."` | `true` |
| 6 | `alert-machine` | *(omitted)* | `"A machine cannot be read"` | `"Alerts after 3 missed checks in a row, and when it returns."` | `true` |
| 7 | `remote` | `"Remote Machines"` | `"Check them too"` | `"Connects once a minute over SSH for alerts, History, and widgets."` | `true` |
| 8 | `sound` | `"Sound"` | `"Play a sound with each alert"` | `"Plays the system Glass sound with each notification."` | `false` |

##### Command: `machines` (0 items)
No command preferences needed.

---

## 3. Widget design

### Storage and machine selection
- **LocalStorage key:** `"widget-machine"`, storing JSON `{ id: string, name: string }` (or absent/`"local"` for `This Mac`).
- **Fallback:** If the saved `id` is no longer in `LocalStorage("machines")` (the machine was removed), `LiveStats` resets `"widget-machine"` to `This Mac` (`"local"`) so the card never stays stuck on a deleted machine.

### Dashboard action(s)
- **Launcher guard:** Render only when `!IS_TINYCAST` (`src/ui/launcher.ts`), because Tinycast has no widgets and shows only 5.5 rows in its Actions menu.
- **Which rows/panes offer it:** Every selected row in **Dashboard** (`Overview` through `System` and `History`), via `MoreActions` (`src/dashboard.tsx`). Not shown on `BlockedScreen` (when a remote machine has no reading yet).
- **Where in the Actions menu:** Inside the lower `<ActionPanel.Section>` of `MoreActions`, right after `Show Machines` and before `Open Activity Monitor` / `Open Extension Preferences`. Primary pane actions (`Show Processes`, `Copy Readings`, `Refresh`, `Open in Terminal`) stay above it so Return and the first 5 rows never change.
- **Exact titles and behavior:**
  - When viewing a machine that is **not** currently shown in Live Stats:
    - **Title:** `"Show in Live Stats Widget"` (`Icon.Pin`)
    - **Action:** Saves `{ id, name }` to `LocalStorage("widget-machine")`.
    - **Toast:**
      - For `This Mac` or when background check is running: `title: "Live Stats now shows <name>"`
      - For a remote machine when `await isBackgroundOff()` is true (or `latest(id)` is missing): `title: "Live Stats now shows <name>"`, `message: "Turn on Check for Problems to update it every minute"`
  - When viewing a **remote** machine that **is already** shown in Live Stats:
    - **Title:** `"Show This Mac in Live Stats Widget"` (`Icon.Desktop`)
    - **Action:** Removes `"widget-machine"` (reverts to `This Mac`).
    - **Toast:** `title: "Live Stats now shows This Mac"`
  - When viewing **This Mac** and it is already shown in Live Stats: omit the action (matching how `Machines` hides `"Open This Machine First"` when already active).

### What `Live Stats` shows for a remote machine
- **Zero SSH connections from the widget:** When `"widget-machine"` is remote, `LiveStats` does not call `useMachine`. It polls local files every `10_000` ms (`LOOK_MS`, matching `src/widgets/machine-status.tsx`) using:
  - `readLog(id, now - HOUR_MS)` (`src/store/log-files.ts`) for the past hour's 1-minute chart points.
  - `latest(id)` (`src/store/readings.ts`) for the latest reading time (`at`), `snapshot`, and `failure`.
  - `watchStates()[id]` + `confirmed(problems(...), state, CONFIRM.remote)` (`src/alerts/watch.ts`) so warning colors match `Machines` and alerts.
  - `isBackgroundOff()` (`src/store/background.ts`).
- **Honest time window:** Points come from `readLog` at their recorded timestamps, with `end={Date.now()}` and no invented point at `"now"`. If checks stopped 10 minutes ago, the line stops 10 minutes before the right edge.
- **How it shows machine name and 1-minute age:** `Widget.Charts` has no card subtitle, and `Widget.Charts.Item.title` truncates first when narrow. So keep `title` as the plain metric name (`CPU`, `Memory`, etc.), and add a compact leading accessory on the **first visible chart item only**:
  - **Accessory text:** `"<shortName> · <age>"` (with `Icon.HardDrive` tinted `Color.SecondaryText`), where `shortName` caps long names at 12 characters (`…`) and `<age>` is `"<1m ago"` under 60 s or `"<N>m ago"` from 1 minute on (e.g., `build-mac · 1m ago`).
  - **Accessory tooltip:** `"<fullName> · Updated <age> by Check for Problems (once a minute)"`
  - **Item click action:** `"Open <Metric>"` launches `dashboard` with `{ machine: id, name, pane: c.pane }`.
  - **Widget-level `ActionPanel`:** Includes `"Open Dashboard"` and `"Open Extension Preferences"` (plus `"Show This Mac Instead"` when showing a remote machine).

### Figure checkboxes (`Live Stats Widget`)
- Eight grouped checkboxes at Extension level (`widget-cpu`, `widget-memory`, `widget-gpu`, `widget-rx`, `widget-tx`, `widget-temperature`, `widget-disk`, `widget-battery`), listed in the exact table in Section 2A.
- **Defaults:** `CPU`, `Memory`, `GPU`, and `Download` are `true` (filling one full-width 4-chart page by default, matching current `Live Stats`); `Upload`, `Temperature`, `Disk`, and `Battery` are `false`.
- **Dynamic skipping:**
  - `GPU` is skipped when `gpuUsage(s) === undefined` and `rows` have no `gpu` points.
  - `Battery` is skipped when `!valueOf(s.battery)` and `rows` have no `battery` points.
  - `Temperature` uses `temperatureUnit` (`c` or `f`) and `limits.temperature`.
  - Status colors (`levelText`) apply to `CPU`, `Memory`, `Disk`, `Temperature`, and `Battery`; `GPU`, `Download`, and `Upload` stay normal secondary text.

### Empty and error states (exact copy)

All empty/error states render `<Widget.EmptyState title="..." subtitle="..." />` inside `<Widget.Charts actions={...}>` so actions remain available via Return / `⌘K`.

| State | Condition | `title` | `subtitle` | Actions (in order) |
|---|---|---|---|---|
| **No figures selected** | All 8 `widget-*` checkboxes unchecked | `No figures chosen` | `Turn at least one on in Statglass settings` | `Open Extension Preferences`, `Open Dashboard` |
| **This Mac failed** | `machine === "local"` and `failed && !ready` | `This Mac could not be read` | `Press Return to open the Dashboard` | `Open Dashboard`, `Open Extension Preferences` |
| **Remote: background check off** | Remote and `await isBackgroundOff()` | `Background check is off` | `Press Return to check ${name} every minute` | `Turn on Background Check`, `Show This Mac Instead`, `Open Dashboard` |
| **Remote: checks disabled in Check for Problems** | Remote, `!last`, and `LocalStorage("bg-checks-remotes") === "off"` (written by `CheckProblems` when `own.remote === false`) | `Remote checks are off` | `Turn on "Check them too" in Check for Problems` | `Open Dashboard`, `Show This Mac Instead` |
| **Remote: never checked yet** | Remote, not off, `!last` | `${name} not checked yet` | `Press Return to check every minute` | `Turn on Background Check`, `Open Dashboard`, `Show This Mac Instead` |
| **Remote: stale (>12 min old)** | Remote, `last` exists, `now - last.at > 12 * 60_000` | `No recent check for ${name}` | `Last seen ${age}. Open Dashboard to check now` | `Open Dashboard`, `Show This Mac Instead` |
| **Remote: last check failed** | Remote, recent `last`, `last.failure` present | `${name}: ${last.failure.title}` | `Checked ${age} ago. Press Return to open Dashboard` | `Open Dashboard`, `Show This Mac Instead` |
| **Remote: enabled figures missing** | Remote, recent `last` with no failure, 0 charts have values or log points | `Nothing to chart for ${name}` | `Pick other figures in settings, or open Dashboard` | `Open Extension Preferences`, `Open Dashboard`, `Show This Mac Instead` |

---

## 4. Migration

Raycast keys preference values by `"name"` and stores **extension** preferences separately from **command** preferences (`getPreferenceValues()` only returns keys declared at the current scope, and Raycast offers no API to migrate preference values programmatically).

1. **Kept at Extension level with the same `"name"` (`motion`, `temperatureUnit`, `cpuHigh`, `memoryHigh`, `diskHigh`, `temperatureHigh`):**
   - **Zero loss.** Changing `"title"` (e.g. `CPU Is High At` -> `CPU High At`) or `"description"` preserves every existing user value.
2. **Moved from Extension level to `dashboard` or `processes` (`listRows`, `publicIp`, `pingHost`, 8 optional `pane-*`, `firstSort`):**
   - **Resets once to `"default"`** under the command's new bucket; the old extension-level entry is ignored by Raycast and Tinycast.
   - `publicIp` safely resets to `"off"`, so no external IP request starts unexpectedly.
   - Because Statglass has not yet shipped Phase 7 (Release), making this scope change now affects virtually no end users. If moved after launch, note it in release notes.
3. **Removed (`pane-cpu`, `pane-memory`, `pane-disk`, `pane-network`, `pane-system`):**
   - Those five core rows always appear in Dashboard again.
4. **Added (`widget-cpu` through `widget-battery`):**
   - New keys start at their defaults (`CPU`, `Memory`, `GPU`, `Download` on; rest off), matching the widget's current output seamlessly.

---

## 5. Open questions for the user

1. **Remove the 5 core `Dashboard Rows` checkboxes (`CPU`, `Memory`, `Disk`, `Network`, `System`), or move all 13 under `Dashboard`?**
   - *Recommendation:* Remove the 5 core checkboxes and keep only the 8 optional rows (`GPU`, `Ping`, `Power`, `Bluetooth`, `Sensors`, `Ports`, `Services`, `History`). Nobody turns off CPU or Memory in a system monitor.
2. **Keep `Rows in Each List` (`Detail List Rows`) under `Dashboard`, or remove it and fix lists at 5 rows?**
   - *Recommendation:* Keep it under `Dashboard` (`Detail List Rows`, default `5`). Moving it out of Extension settings removes the clutter while preserving tall-screen flexibility.
3. **Offer `Upload`, `Temperature`, `Disk`, and `Battery` as the extra `Live Stats` checkboxes, or include `Power` (watts) too?**
   - *Recommendation:* Stick to those 4 extras (8 checkboxes total: 4 on, 4 off). `Power` is missing on Linux and many remote setups, and 8 items fill two full 4-chart pages cleanly.
4. **Show `<shortName> · <age>` only on the first `Live Stats` chart item, or on every item?**
   - *Recommendation:* First item only, with the full machine name and exact check time in its tooltip. Repeating the machine name on every item causes narrow cards to truncate metric titles like `Download`.
5. **When pinning a remote machine to `Live Stats` while `Check for Problems` is off, should Dashboard only warn via toast or turn background checks on automatically?**
   - *Recommendation:* Warn in the toast and offer `Turn on Background Check` inside the widget's empty state. That avoids silently starting a minute-by-minute SSH job from Dashboard.

---

## Review notes (coordinator, 2026-12-15)

Checked against the code: the moved settings are read only where section 2 says (`readPrefs` callers, `processes.tsx:107`,
`dashboard.tsx:183-186`, `use-machine.ts:87-127`); Tinycast merges command preferences with the extension's
(`ExtensionManager.swift`), as Check for Problems already relies on; the copy's figures (Smooth falls back on battery, 100 GB,
20 %, 2 or 3 checks) match `use-machine.ts`, `problems.ts` and `watch.ts`. Three changes to the proposal:

1. **Tinycast would show the eight widget checkboxes too**, at extension level, where they do nothing. Fewer settings is the goal,
   so one dropdown, "Live Stats Shows", with three or four fixed sets (CPU, Memory, GPU, Download / CPU, Memory, Temperature,
   Battery / ...) is an alternative to eight checkboxes. Decide with the user.
2. **Drop the "Remote checks are off" widget state.** It needs a new LocalStorage key written by Check for Problems
   (`bg-checks-remotes`); "not checked yet" covers it.
3. **Settings actions in the Dashboard must open the Dashboard's own settings** (`openCommandPreferences`) once rows, ping and
   public IP live there; extension settings keep motion, units and limits.

## Decisions (user, 2026-12-15)

1. The five core row switches (CPU, Memory, Disk, Network, System) are removed; those rows always show.
2. Live Stats figures: one dropdown, "Live Stats Shows" (`widgetSet`), with four fixed sets, instead of eight checkboxes.
3. Pinning a remote machine while the background check is off only warns; the widget offers to turn it on.
4. The machine name and age go on the first chart only, with the full name in its tooltip.
