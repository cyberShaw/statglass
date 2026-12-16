# Statglass Hint & UX Copy Proposal

A complete inventory of user-facing hints, errors, empty states, confirmations, toasts, tooltips, and sentence-style detail rows across `src/` (excluding tests), measured against Statglass's SVG drawing code, Tinycast's SwiftUI layout, and observed Raycast launcher limits.

---

## 1. Rule Set (Going Forward)

### 1.1 Character budgets by place

Where room comes from Statglass or Tinycast source code, the exact pixel width and clipping rule are listed. Where Raycast renders the control natively (closed-source), the budget is a safe ceiling derived from observed truncation.

| Place type | Renderer & constraint | Measured room | Safe budget |
|---|---|---|---|
| **Form `Form.TextField` `error`** | Tinycast wraps inside `358 pt` (`ExtensionFormMetrics.controlWidth`); Raycast truncates single-line around ~30 chars (observed on `"example.com is already watched"`). | Tinycast: ~45 ch/line; Raycast: <30 ch (inferred) | **22 chars** |
| **Form `Form.TextField` `placeholder`** | Tinycast `ExtensionTextField` single-line (`358 - 24 = 334 pt` at 13 pt `.body`). | ~42 chars | **34 chars** |
| **Form `Form.TextField` `info` / `Form.Description`** | Tinycast `info`: macOS `.help()` tooltip on `info.circle` (~250–300 pt wrap) + VoiceOver hint; `Form.Description`: wraps inside `358 pt` (~45 ch/line). Raycast wraps `info` below field. | 2–3 wrapped lines | **110 chars** (max 2 short sentences) |
| **Search bar `placeholder`** | Palette header search field (`750 pt` panel minus icon/dropdown). | ~45–60 chars | **36 chars** |
| **`List.EmptyView` title** | Tinycast `ExtensionListView`: centered `13 pt` text in `726 pt` (wraps). Raycast: centered headline. | ~50+ chars | **36 chars** |
| **`List.EmptyView` description / `BlockedScreen` advice** | Tinycast `blockedCard`: `wrap(s, 360, 13)` (~55 ch/line); Raycast wraps below title. | 2–3 lines (~110–140 chars) | **110 chars** (1–2 short sentences) |
| **`blockedCard` title** | `clipGlyphs(title, 400, 20, "medium")` in `src/charts/notice.ts`. | `400 px` (~36–40 chars) | **34 chars** |
| **Dashboard hero `missingCard` reason** | `clipGlyphs(reason, 334, 17, "medium")` in `src/charts/notice.ts`. Also shown in `overviewCard` (`300 px` at `12 px` -> 44 chars) and `detailsCard` (`39` chars). | `334 px` (31–38 chars depending on glyphs; 38 chars observed cut) | **30 chars** |
| **Dashboard `overviewCard` detail** | `clip(detail + more, 376, 13)` in `src/charts/overview.ts` (`per = 7.28 px`). | `51 chars` (including `", and N more"`) | **38 chars** (leaves 13 chars for `", and N more"`) |
| **Dashboard `summaryCard` / `headline` note** | `clip(note, maxPx, 13)` in `src/charts/card.ts`. `310 px` when no vessel (`42` chars); `248 px` when vessel + 2 facts (`34` chars). | `34–42 chars` | **32 chars** |
| **Detail-list row value (`detailsCard`)** | `clip(text, 264, 12)` in `src/charts/details.ts` (`per = 6.72 px`). Value length also shrinks title width (`400 - len * 6.7 - 14`). | `39 chars` hard clip (cuts to `38` + `…`) | **28 chars** (keeps >= 28 chars for row title) |
| **Toast (`showToast` `title` + `message`)** | Tinycast `ExtensionToastPill`: `title` + `message` share one line (`.lineLimit(1)` on both) inside bottom bar (~`734 pt` minus action group ~`200–280 pt` minus icon/padding/`Copy` button). Raycast wraps `message` to ~2 lines. | ~330–440 pt combined (~45–55 chars total; less on `.failure` with `Copy`) | **Title <= 24 chars; combined `title + message` <= 45 chars** (or omit `message` when title suffices) |
| **HUD (`showHUD`)** | Tinycast `MessageHUDView`: `.lineLimit(1)` inside `420 pt` (`hudMaxWidth`), `368 pt` text slot at `12 pt` medium. | ~52 chars | **44 chars** |
| **Notification (`notify`)** | macOS Notification Center banner (wraps, ~2–3 lines previewed). | ~100–120 chars | **Title <= 36 chars; body <= 80 chars** |
| **Confirmation dialog (`confirmAlert`)** | Tinycast `DialogView`: `dialogCompactWidth = 290 pt`, `246 pt` inner text width (~32–36 ch/line). Buttons stay side-by-side (`singleLine: true`) inside `254 pt` if short. | Title: ~2 lines; message: wraps vertically; button: ~14 chars | **Title <= 34 chars; message <= 110 chars; button <= 14 chars** |
| **Widget `Widget.EmptyState`** | Raycast-only (`LiveStats`, `MachinesWidget`). Exact Raycast widget pixel width is not in Tinycast's source; narrowest Root Search widget card is ~1/3–1/2 width. | Unknown in code; narrow card safe estimate | **Title <= 26 chars; subtitle <= 42 chars** |
| **Accessory / Dropdown `tooltip`** | Tinycast `.help()` native tooltip (wraps ~250–300 pt); Raycast native tooltip. | ~40–45 ch/line | **55 chars** (1 short phrase/sentence) |

### 1.2 Where long help goes

1. **Before submission, not in `error`:** Put format rules, allowed characters, and examples in **`placeholder`** (short example, <= 34 chars) and **`Form.TextField` `info`** or **`Form.Description`** (full rule, <= 110 chars). Keep `error` <= 22 chars naming only what is wrong and the fix.
2. **Do not echo user input in tight single-line errors:** In `Form.TextField` `error`, the user is looking directly at the field. Say `"Already watched"` instead of repeating `"example.com is already watched"`.
3. **Do not pack explanations into one-line toasts or detail values:**
   - A `showToast` failure has `~45 chars` total across `title + message` in Tinycast (with the `Copy` button taking ~`50 pt`). Put only the crisp reason in `toast.message` (<= 22 chars) or leave long multi-sentence SSH advice on `BlockedScreen` / `List.EmptyView`, never concatenated into `toast.message`.
   - A `detailsCard` row hard-clips at 39 chars. Never put a policy explanation (`"Starting and stopping is left to you"`) or long error string in a detail value; shorten to <= 28 chars or leave action hints to the ⌘K menu.
4. **Do not put help items in the ⌘K action menu:** Tinycast's `ExtensionActionsPanel` displays **5 rows** (`visibleRows = 5.5`, `320 pt` wide) before scrolling. Keep action menus strictly for actions; put orientation help in `List.EmptyView`, `BlockedScreen`, `Form` `info`, or `helperCard`.
5. **Confirmations state consequence, not marketing:** When a card (`helperCard`) already explained what a feature adds, the `confirmAlert` dialog only names the object, disk/system change, and reversibility.

### 1.3 House copy & UX writing rules

- **Plain, short words:** Prefer `"try again"`, `"use"`, `"open"`, `"cannot"` over `"additional"`, `"verification"`, `"authentication"`, `"permits"`.
- **Say what happened and what to do:** Errors and empty states name the problem first, then the recovery step.
- **No jargon or raw internal codes as the primary message:** Avoid exposing `"exit code 255"`, `"SIGKILL"`, `"SSL"`, `"UID"` unless secondary; use `"certificate"`, `"username"`, `"SSH key"`, `"admin rights"`.
- **No `"please"`:** Direct, calm imperative (`"Enter a web address"`, `"Check the username"`).
- **Sentence case:** Everywhere except proper nouns (`Statglass`, `Mac`, `Tailscale`, `SSH`, `Docker`, `Podman`, `IPv4`, `IPv6`, `CPU`, `GPU`, `ID`) and command/field names (`Dashboard`, `History`, `Username`, `Check for Problems`).
- **No ending period on one-line hints:** `Form.TextField` `error` and `placeholder`, `missingCard` reasons, `detailsCard` values, `toast` titles/messages, `showHUD`, `Widget.EmptyState` titles/subtitles, and single-clause `tooltip`s omit the trailing period. Multi-sentence descriptions (`BlockedScreen` `advice`, `confirmAlert` `message`, `Form.Description`, multi-sentence `info`) keep periods between and at the end of sentences.
- **Consistent vocabulary (`PRODUCT.md`):** Use `"machine"` (not host/node in prose), `"this Mac"`, `"helper"`, `"Super / Performance / Efficiency cores"`.
- **Say each idea once:** Do not repeat the field title or card title inside its error or subtitle.

---

## 2. Inventory and Proposals by Place Type

### 2.1 Forms (`error`, `info`, `placeholder`, `Form.Description`, `searchBarPlaceholder`)

#### `Form.TextField` `error` (budget: 22 chars)

| File:Line | Current text | Len | Budget | Cut off today? | Proposed text | Why |
|---|---|---|---|---|---|---|
| [src/ui/website-actions.tsx:22](../../src/ui/website-actions.tsx#L22) | `A web address, such as example.com or https://example.com/health` | 64 | 22 | **Yes** | `Enter a web address` | Far over budget; move format examples to `placeholder` and `info` before submission. |
| [src/ui/website-actions.tsx:23](../../src/ui/website-actions.tsx#L23) | `` `${websiteName(url)} is already watched` `` (e.g. `example.com is already watched`) | 30+ | 22 | **Yes** (observed) | `Already watched` | Echoing the typed URL caused truncation; the field already shows the URL. |
| [src/remote/target.ts:17](../../src/remote/target.ts#L17) (via `machine-form.tsx:57`) | `Enter a host name or address.` | 29 | 22 | **Yes** (Raycast edge) | `Enter a host or IP` | Over 22-char budget; removes ending period on one-line hint. |
| [src/remote/target.ts:18](../../src/remote/target.ts#L18) (via `machine-form.tsx:57`) | `Put the username in its own field, not in the host.` | 51 | 22 | **Yes** | `Put user in Username` | Far over budget; names the target field directly without ending period. |
| [src/remote/target.ts:20](../../src/remote/target.ts#L20) (via `machine-form.tsx:57`) | `Use a host name, SSH alias or IP address, without spaces or symbols.` | 68 | 22 | **Yes** | `No spaces or symbols` | Examples already live in `placeholder` and `info`; error only needs the rule violated. |
| [src/remote/target.ts:21](../../src/remote/target.ts#L21) (via `machine-form.tsx:66`) | `Use only letters, numbers, dots, dashes and underscores.` | 56 | 22 | **Yes** | `Invalid characters` (move allowed chars to `info`) | 56 chars truncates; move allowed character rule to `Username` `info` before submission. |
| [src/remote/target.ts:23](../../src/remote/target.ts#L23) (via `machine-form.tsx:74`) | `Enter a port from 1 to 65535.` | 29 | 22 | **Yes** (Raycast edge) | `Use 1 to 65535` | Shorter, states valid range, removes ending period. |

#### `Form.TextField` `placeholder`, `info`, and `Form.Description`

| File:Line | Slot | Current text | Len | Budget | Cut off today? | Proposed text | Why |
|---|---|---|---|---|---|---|---|
| [src/ui/website-actions.tsx:35](../../src/ui/website-actions.tsx#L35) | `placeholder` | `example.com` | 11 | 34 | No | `example.com or https://…` | Gives both domain-only and full URL examples upfront (moved from `error`). |
| [src/ui/website-actions.tsx:38](../../src/ui/website-actions.tsx#L38) | `info` | `Checked from this Mac once a minute: whether it answers, how fast, and when its certificate expires. Only the site itself sees the request.` | 139 | 110 | No (wraps / tooltip) | `Domain or http/https URL. Checked every minute from this Mac; only the site sees it.` | Adds accepted URL rule (from `error`) while tightening from 139 to 84 chars. |
| [src/ui/machine-form.tsx:54](../../src/ui/machine-form.tsx#L54) | `placeholder` | `box, box.local or 10.20.30.20` | 30 | 34 | No | *(keep)* | Clear examples within 34-char budget. |
| [src/ui/machine-form.tsx:55](../../src/ui/machine-form.tsx#L55) | `info` | `A name from your SSH settings, a host name or an IP address.` | 60 | 110 | No | `SSH alias, machine name, or IP address` | Tighter, matches `PRODUCT.md` ("machine"), no ending period for single-line `info`. |
| [src/ui/machine-form.tsx:64](../../src/ui/machine-form.tsx#L64) | `placeholder` | `From your SSH settings` | 22 | 34 | No | *(keep)* | Clear; add `info="Letters, numbers, dots, dashes, and underscores"` (47 chars) so format rule appears before submit. |
| [src/ui/machine-form.tsx:72](../../src/ui/machine-form.tsx#L72) | `placeholder` | `From your SSH settings` | 22 | 34 | No | *(keep)* | Clear; optionally add `info="Port 1 to 65535, or leave blank for SSH default"` (48 chars). |
| [src/ui/machine-form.tsx:77](../../src/ui/machine-form.tsx#L77) | `placeholder` | `Same as the host` | 16 | 34 | No | *(keep)* | Short and clear. |
| [src/ui/machine-form.tsx:78](../../src/ui/machine-form.tsx#L78) | `Form.Description` | `Statglass signs in with your existing SSH keys. It never asks for a password.` | 77 | 110 | No | *(keep)* | Clear, two sentences, reassuring trust statement. |

#### `searchBarPlaceholder` (budget: 36 chars)

| File:Line | Current text | Len | Budget | Cut off today? | Proposed text | Why |
|---|---|---|---|---|---|---|
| [src/dashboard.tsx:296](../../src/dashboard.tsx#L296) | `Search metrics` | 14 | 36 | No | *(keep)* | Clear and short. |
| [src/machines.tsx:191](../../src/machines.tsx#L191) | `Search machines` | 15 | 36 | No | *(keep)* | Clear and short. |
| [src/processes.tsx:237](../../src/processes.tsx#L237) | `Search by name, process ID or user` | 34 | 36 | No | *(keep)* | Fits budget; tells user all searchable fields. |
| [src/world-clock.tsx:75](../../src/world-clock.tsx#L75) | `Search cities and time zones` | 28 | 36 | No | *(keep)* | Fits budget and names both search keys. |
| [src/world-clock.tsx:178](../../src/world-clock.tsx#L178) | `Search your cities` | 18 | 36 | No | *(keep)* | Clear and short. |
| [src/ui/website-actions.tsx:63](../../src/ui/website-actions.tsx#L63) | `Search websites` | 15 | 36 | No | *(keep)* | Clear and short. |
| [src/ui/container-actions.tsx:130](../../src/ui/container-actions.tsx#L130) | `Search containers` | 17 | 36 | No | *(keep)* | Clear and short. |
| [src/ui/blocked.tsx:39](../../src/ui/blocked.tsx#L39) | `What next?` | 10 | 36 | No | `Filter actions` | Search bar filters the recovery rows; `"What next?"` reads like a heading, not a filter prompt. |

---

### 2.2 `List.EmptyView` & `BlockedScreen` / `blockedCard` (titles & descriptions/advice)

Note: `BlockedScreen` renders as `List.EmptyView` in Raycast and as `blockedCard` (SVG) in Tinycast (`title` clipped at `400 px` at `20 px` Space Grotesk medium = ~36–40 chars; `advice` wrapped at `360 px`). `explainSshError` titles also feed `use-extra.ts` -> `missingCard` (`30`-char budget), and `advice` also feeds `toast.message` in `machine-actions.tsx` and `end-process.ts` (`~45`-char combined toast budget!).

#### `List.EmptyView` & `blockedCard` screens

| File:Line | Current text | Len | Budget | Cut off today? | Proposed text | Why |
|---|---|---|---|---|---|---|
| [src/ui/website-actions.tsx:65](../../src/ui/website-actions.tsx#L65) | `No websites yet` (no `description`) | 15 / 0 | 36 / 110 | No | Title: `No websites yet` / Description: `Add a site to check uptime and certificates` (43) | Adds clear next step when user removes the last site from the Websites list. |
| [src/ui/container-actions.tsx:131](../../src/ui/container-actions.tsx#L131) | `reading.reason` (no `description`) | 10–29 / 0 | 36 / 110 | No | Keep `reading.reason`; add `description="Start Docker or Podman, or check connection"` when `!reading.ok` (50) | Empty list currently states failure without telling user how to recover. |
| [src/processes.tsx:242](../../src/processes.tsx#L242) | `all ? "No matching processes" : "Reading processes"` (no `description`) | 21 / 17 | 36 / 110 | No | Keep titles; add `description={all ? "Clear search to see all processes" : undefined}` (33) | Distinguishes filtered empty state from loading and names the recovery action. |
| [src/world-clock.tsx:103](../../src/world-clock.tsx#L103) | Title: `No city found` / Desc: `Try a larger city in the same time zone.` | 13 / 40 | 36 / 110 | No | Title: `No city found` / Desc: `Try a larger city in the same time zone` | Drops trailing period on one-line description. |
| [src/dashboard.tsx:278](../../src/dashboard.tsx#L278) & [src/processes.tsx:202](../../src/processes.tsx#L202) | `` `${name} needs your approval` `` | 19 + name | 34 | **Yes** (if `name` > 15 chars) | `` `Approve ${name}` `` (or `shortName(name)`) | `"My Mac Studio needs your approval"` is 33 chars (`347 px` of `400 px`); longer names clip in `blockedCard`. |
| [src/dashboard.tsx:278](../../src/dashboard.tsx#L278) | `` `Reading ${name === "This Mac" ? "this Mac" : name}` `` | 8 + name | 34 | No (unless long name) | *(keep, using `shortName` if needed)* | Clear loading title. |
| [src/ui/blocked.tsx:9](../../src/ui/blocked.tsx#L9) (`APPROVAL_ADVICE`) | `Tailscale asks you to confirm this connection in your browser.` | 62 | 110 | No | *(keep)* | Clear two-line explanation; matches primary action `"Approve in Tailscale"`. |
| [src/processes.tsx:213](../../src/processes.tsx#L213) | `` `Sorting by ${SORT_TITLE[sort]} needs the helper` `` | 30–34 | 34 | **Yes** (near edge: `354 px` of `400 px` for `Memory`) | `` `${SORT_TITLE[sort]} sort needs the helper` `` | Trims 4 chars (`30` chars max for `Memory`), giving breathing room in `blockedCard`. |
| [src/processes.tsx:214](../../src/processes.tsx#L214) | `` `The commands built into ${remote.name} do not say how much each process uses. The helper does.` `` | 89 + name | 110 | No | `` `Built-in tools on ${remote.name} omit per-process ${SORT_TITLE[sort]}. Install the helper to see it.` `` | Shorter, names the metric and action clearly. |
| [src/ui/history-pane.tsx:93](../../src/ui/history-pane.tsx#L93) | `` `No history of ${name} yet` `` | 19 + name | 34 | **Yes** (if `name` > 15 chars) | `No history yet` (or `` `No history for ${shortName(name)}` ``) | `"No history of … yet"` clips long machine names in `blockedCard`; machine name is already selected in the list. |
| [src/ui/history-pane.tsx:94](../../src/ui/history-pane.tsx#L94) | `The background check writes down one reading a minute, and tells you when something stays wrong. Press Return to turn it on.` | 125 | 110 | No | `The background check logs a reading every minute and alerts on problems. Press Return to turn it on.` | Tightens from 125 to 100 chars (2 lines instead of 3 in `blockedCard`). |

#### Connection & source trouble (`explainSshError`, `unsupported`, `localSource`, `Live`, `readings.ts`)

Note: `title` must fit `30` chars (also used in `missingCard` via `use-extra.ts:30`). `advice` is shown wrapped in `BlockedScreen` (`110` chars), **but today it is also passed directly to `toast.message`** in `machine-actions.tsx:45,64` and `end-process.ts:30`, where it gets cut off in Tinycast's 1-line toast pill (see Section 2.4).

| File:Line | Current `title` / `advice` | Len | Budget | Cut off today? | Proposed `title` / `advice` | Why |
|---|---|---|---|---|---|---|
| [src/remote/errors.ts:11-12](../../src/remote/errors.ts#L11-L12) | Title: `Host key changed` / Advice: `This can mean the machine was reinstalled, or that something is pretending to be it. Find out why before connecting.` | 16 / 117 | 30 / 110 | **Yes** (in toast; OK in `BlockedScreen`) | Title: `Host key changed` / Advice: `The machine may be reinstalled or spoofed. Verify its identity before connecting.` | Keeps security warning intact while tightening `advice` to 81 chars. |
| [src/remote/errors.ts:18-19](../../src/remote/errors.ts#L18-L19) | Title: `Host key not trusted` / Advice: `Open this machine in Terminal and verify its host key before connecting.` | 20 / 70 | 30 / 110 | **Yes** (in toast) | *(keep title & advice)* | Clear in `BlockedScreen`; stop passing `advice` into 1-line toast (use `title` only in toast). |
| [src/remote/errors.ts:24](../../src/remote/errors.ts#L24) | Title: `SSH user not allowed` / Advice: `Set the right username for this machine.` | 20 / 40 | 30 / 110 | **Yes** (in toast) | *(keep; drop period in short toast context)* | Clear and actionable. |
| [src/remote/errors.ts:27-28](../../src/remote/errors.ts#L27-L28) | Title: `Tailscale approval needed` / Advice: `Approve this connection in Tailscale, then try again.` | 25 / 53 | 30 / 110 | **Yes** (in toast) | *(keep)* | Clear and fits `missingCard` (`212 px` of `334 px`). |
| [src/remote/errors.ts:34-35](../../src/remote/errors.ts#L34-L35) | Title: `Sign-in was refused` / Advice: `Check the username, and that this machine accepts one of your SSH keys.` | 19 / 73 | 30 / 110 | **Yes** (in toast) | Title: `Sign-in refused` / Advice: `Check the username and make sure your SSH key is accepted.` | Tighter, direct wording. |
| [src/remote/errors.ts:41-42](../../src/remote/errors.ts#L41-L42) | Title: `Too many SSH keys tried` / Advice: `Limit the keys offered by your SSH agent for this machine.` | 23 / 58 | 30 / 110 | **Yes** (in toast) | *(keep)* | Clear; `"SSH agent"` is appropriate for SSH users. |
| [src/remote/errors.ts:48-49](../../src/remote/errors.ts#L48-L49) | Title: `SSH connection refused` / Advice: `Check that the SSH server is on. On a Mac, turn on Remote Login.` | 22 / 64 | 30 / 110 | **Yes** (in toast) | *(keep)* | Names the exact macOS setting (`Remote Login`). |
| [src/remote/errors.ts:53](../../src/remote/errors.ts#L53) | Title: `SSH setup timed out` / Advice: `Try connecting again; the machine may be waking up.` | 19 / 52 | 30 / 110 | **Yes** (in toast) | *(keep)* | Clear and reassuring. |
| [src/remote/errors.ts:55](../../src/remote/errors.ts#L55) | Title: `SSH server timed out` / Advice: `Check that the machine is reachable, then try again.` | 20 / 52 | 30 / 110 | **Yes** (in toast) | *(keep)* | Clear. |
| [src/remote/errors.ts:57](../../src/remote/errors.ts#L57) | Title: `Connection timed out` / Advice: `Check that the machine is online, then try again.` | 20 / 49 | 30 / 110 | **Yes** (in toast) | *(keep)* | Clear. |
| [src/remote/errors.ts:60-61](../../src/remote/errors.ts#L60-L61) | Title: `Machine name not found` / Advice: `Check the name, then try again when this Mac is online or awake.` | 22 / 64 | 30 / 110 | **Yes** (in toast) | *(keep)* | Clear. |
| [src/remote/errors.ts:65](../../src/remote/errors.ts#L65) | Title: `Machine unreachable` / Advice: `Check that this Mac and the machine are on a working network.` | 19 / 60 | 30 / 110 | **Yes** (in toast) | *(keep)* | Clear. |
| [src/remote/errors.ts:67](../../src/remote/errors.ts#L67) | Title: `Connection interrupted` / Advice: `Try connecting again.` | 22 / 21 | 30 / 110 | No | *(keep)* | Short and clear. |
| [src/remote/errors.ts:69](../../src/remote/errors.ts#L69) | Title: `Remote shell missing` / Advice: `Check that this machine has /bin/sh.` | 20 / 36 | 30 / 110 | **Yes** (in toast) | *(keep)* | Specific and actionable. |
| [src/remote/errors.ts:72](../../src/remote/errors.ts#L72) | Title: `Connection closed` / Advice: `The machine ended the connection. Trying again.` | 17 / 47 | 30 / 110 | **Yes** (in toast) | *(keep)* | Clear. |
| [src/remote/errors.ts:78](../../src/remote/errors.ts#L78) | Title: `SSH failed` / Advice: `` clean || `SSH exited with code ${exitCode ?? "unknown"}.` `` | 10 / <=120 | 30 / 110 | **Yes** (in toast; raw stderr) | Title: `SSH failed` / Advice: `` clean || `SSH stopped unexpectedly (code ${exitCode ?? "?"}).` `` | Avoids jargon `"exited with code"` when no stderr exists; keep stderr snippet <= 90 chars. |
| [src/remote/errors.ts:83-84](../../src/remote/errors.ts#L83-L84) | Title: `` `${system} is not supported yet` `` / Advice: `Statglass reads Linux and macOS machines.` | 28 (Windows) / 41 | 30 / 110 | **Yes** (in toast) | *(keep)* | Fits `missingCard` (`246.8 px` of `334 px`). |
| [src/sources/local.ts:46-47](../../src/sources/local.ts#L46-L47) | Title: `Helper stopped` / Advice: `stderr` (<=160) or `` `The helper stopped with code ${code ?? "unknown"}.` `` | 14 / <=160 | 30 / 110 | No (wraps) | Title: `Helper stopped` / Advice: `` stderrSlice(90) || `Statglass helper stopped unexpectedly.` `` | Removes internal exit code from primary user-facing text. |
| [src/sources/local.ts:63-64](../../src/sources/local.ts#L63-L64) | Title: `Readings stopped` / Advice: `stderr` (<=160) or `` `Stopped with code ${code ?? "unknown"}.` `` | 16 / <=160 | 30 / 110 | No (wraps) | Title: `Readings stopped` / Advice: `` stderrSlice(90) || `Could not read this Mac. Try again.` `` | Adds clear next step and avoids exit code jargon. |
| [src/sources/live.ts:108](../../src/sources/live.ts#L108) | Title: `No answer` / Advice: `The machine connected but sent nothing.` | 9 / 39 | 30 / 110 | No | *(keep)* | Clear. |
| [src/sources/ssh.ts:109](../../src/sources/ssh.ts#L109) & [src/store/readings.ts:56](../../src/store/readings.ts#L56) | Title: `No answer` / Advice: `The machine did not answer in time.` | 9 / 35 | 30 / 110 | No | *(keep)* | Clear. |
| [src/store/readings.ts:62](../../src/store/readings.ts#L62) | Title: `Needs your approval` / Advice: `Open it in Statglass to approve it.` | 19 / 36 | 30 / 110 | No | *(keep)* | Clear. |

---

### 2.3 Dashboard Hero Card Reasons (`missingCard`, `REASON.*`, `panes.ts`, `overviewCard`, `summaryCard`)

#### `missingCard` reasons (budget: 30 chars / `334 px` at `17 px` Space Grotesk medium)

| File:Line | Current text | Len | Budget | Cut off today? | Proposed text | Why |
|---|---|---|---|---|---|---|
| [src/core/snapshot.ts:15](../../src/core/snapshot.ts#L15) (`REASON.collecting`) | `Collecting` | 10 | 30 | No (`83.2 px`) | *(keep)* | Short and clear. |
| [src/core/snapshot.ts:16](../../src/core/snapshot.ts#L16) (`REASON.notReported`) | `Not reported by this machine` | 28 | 30 | No (`241.3 px`) | `Not reported` | Tighter; fits `overviewCard` missing column and `detailsCard` cleanly too. |
| [src/core/snapshot.ts:17](../../src/core/snapshot.ts#L17) (`REASON.needsHelper`) | `Needs the Statglass helper` | 26 | 30 | No (`222.0 px`) | `Needs the helper` | Uses consistent short term `"helper"` (`PRODUCT.md`); leaves room in `overviewCard`. |
| [src/core/snapshot.ts:18](../../src/core/snapshot.ts#L18) (`REASON.noBattery`) | `No battery` | 10 | 30 | No (`86.2 px`) | *(keep)* | Clear. |
| [src/core/snapshot.ts:19](../../src/core/snapshot.ts#L19) (`REASON.noFans`) | `No fans` | 7 | 30 | No (`62.6 px`) | *(keep)* | Clear. |
| [src/core/snapshot.ts:20](../../src/core/snapshot.ts#L20) (`REASON.noGpu`) | `No supported GPU found` | 22 | 30 | No (`203.5 px`) | *(keep)* | Clear. |
| [src/core/snapshot.ts:21](../../src/core/snapshot.ts#L21) (`REASON.unreadable`) | `Could not be read` | 17 | 30 | No (`146.0 px`) | *(keep)* | Clear. |
| [src/core/panes.ts:144](../../src/core/panes.ts#L144) (`NO_WEBSITES`) | `No websites watched yet` (was `Add a website to see whether it answe…` before hand-shortening) | 23 | 30 | No (`207.9 px`; previously cut at ~38 ch) | `No websites yet. Return to add` (`254.2 px` — fits `334 px`) | Names both the empty state and the next action (`Return` triggers `AddWebsiteAction`). |
| [src/core/panes.ts:195](../../src/core/panes.ts#L195) | `No disks found` | 14 | 30 | No (`122.1 px`) | *(keep)* | Clear. |
| [src/core/panes.ts:245](../../src/core/panes.ts#L245) | `Bluetooth is off` | 16 | 30 | No (`127.1 px`) | *(keep)* | Clear. |
| [src/core/panes.ts:248](../../src/core/panes.ts#L248) | `No battery levels reported` / `No device connected` | 26 / 19 | 30 | No (`213.5` / `174.0 px`) | *(keep)* | Clear. |
| [src/core/panes.ts:253](../../src/core/panes.ts#L253) | `No temperature sensors found` | 28 | 30 | No (`251.0 px`) | `No sensors found` | Tighter; the row is already titled `Sensors`. |
| [src/parsers/containers.ts:28](../../src/parsers/containers.ts#L28) (`NO_ENGINE`) | `Needs Docker or Podman` | 22 | 30 | No (`204.5 px`) | *(keep)* | Clear. |
| [src/parsers/containers.ts:106](../../src/parsers/containers.ts#L106) | `` `${name} did not answer` `` | 21 | 30 | No (`183.8` / `192.7 px`) | *(keep)* | Clear. |
| [src/parsers/containers.ts:107](../../src/parsers/containers.ts#L107) | `` `Your user cannot reach ${name}` `` | 29 | 30 | No (`252` / `261 px`) | `` `No permission for ${name}` `` (24 ch) | More direct, 5 chars shorter. |
| [src/parsers/containers.ts:109](../../src/parsers/containers.ts#L109) | `` `${name} is not running` `` | 21 | 30 | No (`175.5` / `184.5 px`) | *(keep)* | Clear. |
| [src/parsers/containers.ts:110](../../src/parsers/containers.ts#L110) | `` `${name} could not be read` `` | 24 | 30 | No (`206.7` / `215.7 px`) | *(keep)* | Clear. |
| [src/parsers/containers.ts:115](../../src/parsers/containers.ts#L115) & [src/parsers/services.ts:67](../../src/parsers/services.ts#L67) | `Could not be read` | 17 | 30 | No (`146.0 px`) | *(keep)* | Matches `REASON.unreadable`. |
| [src/parsers/services.ts:17](../../src/parsers/services.ts#L17) (`NO_SYSTEMD`) | `Needs systemd` | 13 | 30 | No (`126.3 px`) | *(keep)* | Clear. |

#### Dashboard hero `overviewCard` / `summaryCard` / `headline` sentence lines (budgets: `overviewCard` detail `38` chars + `", and N more"`; `headline` note `32` chars)

| File:Line | Current text | Len | Budget | Cut off today? | Proposed text | Why |
|---|---|---|---|---|---|---|
| [src/charts/overview.ts:35](../../src/charts/overview.ts#L35) | `Nothing needs your attention` | 28 | 51 | No | *(keep)* | Fits comfortably. |
| [src/alerts/problems.ts:85](../../src/alerts/problems.ts#L85) | `` `${bad.model ?? bad.device} reports a problem. Back up now` `` | 48+ (60+ with `, and N more`) | 38 | **Yes** (with `, and N more`) | `` `${short(bad.model ?? bad.device, 18)} failing — back up` `` (<= 37 ch) | Prevents clipping `"Back up now"` when multiple problems exist. |
| [src/alerts/problems.ts:86](../../src/alerts/problems.ts#L86) | `` `${volume.name} has ${storageSize(volume.available)} free` `` | 28–38 | 38 | **Yes** (long volume name + `, and N more`) | `` `${short(volume.name, 16)}: ${storageSize(volume.available)} free` `` | Keeps free space visible even on long volume names + `, and N more`. |
| [src/alerts/problems.ts:89](../../src/alerts/problems.ts#L89) | `` hog ? `${hog.name} uses ${memorySize(hog.memory)}` : "Close something large" `` | 21–40+ | 38 | **Yes** (long process name + `, and N more`) | `` `${short(hog.name, 20)} uses ${memorySize(hog.memory)}` `` | Prevents process memory figure from being clipped by `, and N more`. |
| [src/alerts/problems.ts:101](../../src/alerts/problems.ts#L101) | `` `${busy.name} uses ${Math.round(busy.cpu)}% of a core` `` | 25–51+ | 38 | **Yes** (e.g. `Google Chrome Helper (Renderer)`) | `` `${short(busy.name, 20)}: ${Math.round(busy.cpu)}% CPU` `` | Keeps percentage visible instead of clipping mid-number. |
| [src/charts/cards.ts:174](../../src/charts/cards.ts#L174) | `` `${storageSize(c.main.available)} free on ${c.main.name}` `` | 25–38+ | 34 | **Yes** (e.g. `100.0 GB free on Macintosh HD - Data` = 36 ch) | `` `${storageSize(c.main.available)} free, ${c.main.name}` `` (or cap name to 18 ch) | Saves 3 chars and avoids cutting `"Macintosh HD - Data"`. |
| [src/core/panes.ts:293-294](../../src/core/panes.ts#L293-L294) | `One service stopped with an error` / `Services that stopped with an error` | 33 / 35 | 42 | No | `1 service failed` / `Services stopped with errors` | Shorter and clearer. |
| [src/core/panes.ts:325](../../src/core/panes.ts#L325) | `` `${websiteName(down[0].url)} is down` `` | 10–50+ | 42 | **Yes** (if URL > 34 chars) | `` `${shortSite(down[0].url, 34)} is down` `` | Keeps `"is down"` visible when a watched URL has a long host or path. |
| [src/core/panes.ts:353-354](../../src/core/panes.ts#L353-L354) | `One container stopped with an error` / `` `${n.failed} containers stopped with an error` `` | 35 / 35+ | 42 | No | `1 container failed` / `` `${n.failed} containers failed` `` | Shorter and consistent with the row's `"N failed"` badge. |

---

### 2.4 Toasts (`showToast`), HUD (`showHUD`), and Notifications (`notify`)

#### Toasts (budget: `title` <= 24 chars; combined `title + message` <= 45 chars for Tinycast's 1-line bottom-bar pill)

| File:Line | Current text | Len (`t` + `m`) | Budget | Cut off today? | Proposed text | Why |
|---|---|---|---|---|---|---|
| [src/ui/website-actions.tsx:25](../../src/ui/website-actions.tsx#L25) | `Watching ${websiteName(url)}` | 9 + site | 24 (45) | **Yes** (if site > ~35 ch) | `Watching ${shortSite(url, 26)}` | Keeps toast within single-line pill on long URLs/paths. |
| [src/ui/website-actions.tsx:89](../../src/ui/website-actions.tsx#L89) | `Stopped watching ${websiteName(url)}` | 17 + site | 24 (45) | **Yes** (if site > ~26 ch) | `Removed ${shortSite(url, 26)}` | Saves 9 chars; matches `Removed <machine>` pattern. |
| [src/ui/machine-actions.tsx:33](../../src/ui/machine-actions.tsx#L33) | `Copying the helper to ${target.name}` | 22 + name | 24 (45) | **Yes** (long name) | `Installing helper…` (or `Installing on ${shortName(target.name)}`) | Shortens prefix by 8 chars. |
| [src/ui/machine-actions.tsx:36-45](../../src/ui/machine-actions.tsx#L36-L45) & `SAY` lines `15-19` | Title: `The helper was not installed` / Msg: `It could not be read on this Mac` · `This machine is not a Mac` · `The folder in its Library could not be changed` · `The copy arrived damaged. Try again` · `It does not run on that Mac, so nothing was installed` · `The machine gave no clear answer` · `` `${r.title}. ${r.advice}` `` | 28 + 25..140 (**53–168**) | 45 total (with `Copy` button) | **Yes (all 7 paths)** | Title: `Helper not installed` (20) / Msg: `Cannot read local file` (22) · `Not a Mac` (9) · `Cannot write Library` (20) · `Damaged copy, try again` (23) · `Cannot run on that Mac` (22) · `No clear answer` (15) · `r.title` (<= 24) | Cuts combined length from 53–168 chars down to 29–44 chars so failure toast never truncates beside `Copy`. |
| [src/ui/machine-actions.tsx:47](../../src/ui/machine-actions.tsx#L47) | `The helper is on ${target.name}` | 17 + name | 24 (45) | No (unless long name) | `Installed helper on ${shortName(target.name)}` | Clearer verb than `"is on"`. |
| [src/ui/machine-actions.tsx:59](../../src/ui/machine-actions.tsx#L59) | `Removing the helper from ${target.name}` | 25 + name | 24 (45) | **Yes** (long name) | `Removing helper…` | Short and crisp during animated wait. |
| [src/ui/machine-actions.tsx:63](../../src/ui/machine-actions.tsx#L63) | Success: `The helper is gone from ${target.name}` | 26 + name | 24 (45) | **Yes** (long name) | `Removed helper from ${shortName(target.name)}` | Active verb, 6 chars shorter. |
| [src/ui/machine-actions.tsx:63-64](../../src/ui/machine-actions.tsx#L63-L64) | Failure: `The helper was not removed` + `SAY[r]` or `` `${r.title}. ${r.advice}` `` | 26 + 25..140 (**51–166**) | 45 total | **Yes** | Title: `Helper not removed` (18) / Msg: shortened `SAY` or `r.title` | Fits failure pill beside `Copy` button. |
| [src/ui/machine-actions.tsx:86](../../src/ui/machine-actions.tsx#L86) | `No app opens SSH links on this Mac` | 34 | 24 (45) | **Yes** (near edge with `Copy` button) | `No app opens SSH links` (22) | Drops redundant `"on this Mac"`. |
| [src/ui/container-actions.tsx:45,48,50](../../src/ui/container-actions.tsx#L45-L50) | Success: `` `${done} ${c.name}` `` + `The list updates within a few seconds` | 10..25 + **37** (**47–62+**) | 45 total | **Yes** | Title: `` `${done} ${short(c.name, 16)}` `` / Msg: `Updates in seconds` (18) | Combined length drops to ~36–44 chars; fits Tinycast pill. |
| [src/ui/container-actions.tsx:48,50](../../src/ui/container-actions.tsx#L48-L50) | Failure: `` `Could not ${verb} ${c.name}` `` + `r.text.split("\n").pop()?.slice(0, 120)` | 16+ + <=120 | 45 total | **Yes** (when engine prints long line) | Title: `` `Could not ${verb} ${short(c.name, 14)}` `` / Msg: `slice(0, 24)` (or `"Check container logs"` when longer) | Prevents 120-char stderr line from clipping; directs user to Logs when long. |
| [src/ui/end-process.ts:25,32-33](../../src/ui/end-process.ts#L25-L33) | `Asking ${where}` · `` `Force quit ${p.name}${on}` `` · `` `Asked ${p.name}${on} to quit` `` · `` `${p.name} had already quit` `` | 15–35+ | 45 total | **Yes** (long process + machine name) | Use `short(p.name, 18)` and `shortName(where)` | Prevents process + machine names from overflowing pill. |
| [src/ui/end-process.ts:30](../../src/ui/end-process.ts#L30) | `result.title` + `result.advice` (SSH `Trouble`) | 10–28 + 21–117 (**31–145**) | 45 total | **Yes** | Pass `result.title` only (or shorten `advice` when <= 22 ch) | SSH `advice` (up to 117 chars) overflows Tinycast's 1-line toast pill. |
| [src/ui/end-process.ts:35](../../src/ui/end-process.ts#L35) | Title: `Nothing was ended` / Msg: `` `Process ${p.pid} now belongs to something else` `` | 17 + 42+ (**59+**) | 45 total | **Yes** | Title: `Process changed` (15) / Msg: `` `PID ${p.pid} is another app` `` (24) | Combined 39 chars; fits beside `Copy` button. |
| [src/ui/end-process.ts:39-40](../../src/ui/end-process.ts#L39-L40) | Title: `` `${local ? "macOS" : where} does not let you end ${p.name}` `` / Msg: `` `It belongs to ${p.user}` `` | 28+ + 15+ (**43–65+**) | 45 total | **Yes** | Title: `` `Cannot end ${short(p.name, 14)}` `` / Msg: `` `Owned by ${p.user}` `` | Combined ~35–42 chars; fits pill. |
| [src/ui/end-process.ts:42](../../src/ui/end-process.ts#L42) | `` `Could not end ${p.name}` `` | 14 + name | 24 (45) | No (unless long name) | `` `Could not end ${short(p.name, 20)}` `` | Safe against long process names. |
| [src/ui/history-pane.tsx:66-67](../../src/ui/history-pane.tsx#L66-L67) | Title: `The background check did not start` / Msg: `Run Check for Problems once from the launcher` | 34 + 45 (**79**) | 45 total | **Yes** | Title: `Could not start check` (21) / Msg: `Run Check for Problems` (22) | Combined 43 chars; removes filler `"The"` and `"once from the launcher"`. |
| [src/ui/history-pane.tsx:77-78](../../src/ui/history-pane.tsx#L77-L78) | Title: `Background check is off` / Msg: `No history or notifications until you turn it on` | 23 + 48 (**71**) | 45 total | **Yes** | Title: `Background check off` (20) / Msg: `History and alerts paused` (25) | Combined 45 chars; fits single-line pill cleanly. |
| [src/ui/widget-action.tsx:22,27](../../src/ui/widget-action.tsx#L22-L27) | Title: `` `Live Stats now shows ${nameOf(machine)}` `` / Msg: `Turn on the background check in History to update it` | 21+ + 52 (**73+**) | 45 total (Raycast wraps) | No (Raycast wraps, wordy) | Title: `` `Widget shows ${shortName(nameOf(machine))}` `` / Msg: `Turn on background check in History` (35) | Concise; avoids wrapping onto 3 lines in Raycast toast. |
| [src/machines.tsx:187](../../src/machines.tsx#L187), [231](../../src/machines.tsx#L231), [src/world-clock.tsx:116](../../src/world-clock.tsx#L116) | `` `Removed ${m.name}` `` · `` `Added ${f.name}` `` · `` `Added ${c.name}` `` | 8+ / 6+ | 24 (45) | No | *(keep)* | Short and clear. |

#### HUD (`showHUD`, budget: 44 chars) and Notifications (`notify`, budget: title 36 / body 80)

| File:Line | Current text | Len | Budget | Cut off today? | Proposed text | Why |
|---|---|---|---|---|---|---|
| [src/dashboard.tsx:105](../../src/dashboard.tsx#L105) | `` `Copied ${PANE_TITLE[pane]} readings` `` | 24–28 | 44 | No | *(keep)* | Short and clear. |
| [src/check-problems.ts:137](../../src/check-problems.ts#L137) | `` `Checked ${where}: ${state}. Statglass now checks every minute` `` | 58–71 | 44 | **Yes** (Tinycast `420 pt` HUD) | `` `Checked ${where}: ${state}` `` (27–38 ch) | Second sentence pushes HUD past Tinycast's `420 pt` maxWidth; schedule is already visible in History. |
| [src/check-problems.ts:130](../../src/check-problems.ts#L130) | `` `${urgent.length - single.length} more problems. Open the Dashboard to see them.` `` | 53+ | 80 | No | `` `${urgent.length - single.length} more problems. Open Dashboard to view.` `` | Tighter for macOS notification banner. |
| [src/alerts/bluetooth-watch.ts:30-31](../../src/alerts/bluetooth-watch.ts#L30-L31) | Title: `` `${label} at ${Math.round(part.percent)}%` `` / Detail: `Charge it now, it may turn off soon.` / `Charge it soon.` | ~20 / 36 | 36 / 80 | No | *(keep)* | Clear, calm urgency escalation. |
| [src/alerts/website-watch.ts:32-36,48-53](../../src/alerts/website-watch.ts#L32-L53) | `` `${name} is down` `` / `c.error` or `` `It answers with error ${c.code}.` `` · `` `${name} is back` `` / `It answers again.` · `` `${name}'s certificate expires…` `` / `Renew it, or visitors will see a warning.` | ~15–45 / 17–41 | 36 / 80 | No | *(keep)* | Clear and actionable. |
| [src/alerts/watch.ts:73,78,92](../../src/alerts/watch.ts#L73-L92) | `` `Cannot read ${c.name}` `` / `` `${f.title}. ${f.advice}` `` · `` `${c.name} is back` `` / `It can be read again.` · `` `${p.title} on ${c.name}` `` / `p.detail` | ~20 / 21–130 | 36 / 80 | No (wraps in Notification Center) | *(keep)* | Notification banners wrap multi-line; good to keep concise. |

---

### 2.5 Confirmation Dialogs (`confirmAlert`, budget: title 34, message 110, button 14)

| File:Line | Current text | Len | Budget | Cut off today? | Proposed text | Why |
|---|---|---|---|---|---|---|
| [src/machines.tsx:177-181](../../src/machines.tsx#L177-L181) | Title: `` `Remove ${m.name} from Statglass?` `` / Msg: `Its history here is deleted. Nothing changes on the machine itself. If you installed the helper there, remove that first.` / Btn: `Remove` | 23+ / 122 / 6 | 34 / 110 / 14 | No (wraps to 4 lines) | Title: `` `Remove ${m.name}?` `` / Msg: `Deletes saved history here. Nothing changes on the machine. Remove its helper first if installed.` / Btn: `Remove` | Shorter title; trims message from 122 to 96 chars while keeping all facts. |
| [src/ui/machine-actions.tsx:25-30](../../src/ui/machine-actions.tsx#L25-L30) | Title: `` `${verb} the helper on ${target.name}?` `` / Msg: `` `This copies one small program to ~/${HELPER_FOLDER} on ${target.name}. It adds temperatures, fans, power, clock speeds and the load of each core. It runs only while you are watching, without admin rights, and you can remove it here.` `` / Btn: `` `${verb} Helper` `` | 22+ / **230+** / 14 | 34 / 110 / 14 | No (wraps to 7–8 lines in `246 pt`) | Title: `` `${verb} helper on ${target.name}?` `` / Msg: `` `Copies the helper to ~/${HELPER_FOLDER}. Runs without admin rights only while watching; remove anytime.` `` / Btn: `` `${verb} Helper` `` | `helperCard` already listed the readings; dialog should state the file change, permission scope, and reversibility crisply (~118 chars, 3–4 lines). |
| [src/ui/machine-actions.tsx:53-56](../../src/ui/machine-actions.tsx#L53-L56) | Title: `` `Remove the helper from ${target.name}?` `` / Msg: `` `This deletes it from ~/${HELPER_FOLDER}. The machine stays in Statglass, with fewer readings.` `` / Btn: `Remove Helper` | 24+ / 107 / 13 | 34 / 110 / 14 | No (3–4 lines) | Title: `` `Remove helper from ${target.name}?` `` / Msg: `` `Deletes ~/${HELPER_FOLDER}. ${target.name} stays in Statglass with fewer readings.` `` / Btn: `Remove Helper` | Slightly tighter and clearer. |
| [src/ui/container-actions.tsx:37-40](../../src/ui/container-actions.tsx#L37-L40) | Title: `` `${verb} ${c.name} on ${where}?` `` / Msg: `Its programs are asked to quit, and ended after 10 seconds.` / Btn: `Stop` / `Restart` | 12+ / 59 / 4–7 | 34 / 110 / 14 | No | *(keep)* | Clear consequence and timing. |
| [src/ui/end-process.ts:16-21](../../src/ui/end-process.ts#L16-L21) | Title: `` `${verb} ${p.name} on ${where}?` `` / Msg: `` `Process ${p.pid} stops at once. Unsaved work in it is lost.` `` or `` `Process ${p.pid} is asked to quit.${local ? " It may ask you to save first." : ""}` `` / Btn: `Force Quit` / `End` | 12+ / 33–64+ / 3–10 | 34 / 110 / 14 | No | *(keep)* | Names process, PID, machine, and unsaved-work consequence clearly. |

---

### 2.6 Widget Empty States (`Widget.EmptyState`, budget: title 26, subtitle 42 — inferred safe budget for Raycast widgets)

| File:Line | Current text | Len | Budget | Cut off today? | Proposed text | Why |
|---|---|---|---|---|---|---|
| [src/widgets/live-stats.tsx:173](../../src/widgets/live-stats.tsx#L173) | Title: `This Mac could not be read` / Sub: `Press Return to open the Dashboard` | 26 / 34 | 26 / 42 | No | *(keep)* | Fits safe widget budget; names cause and action. |
| [src/widgets/live-stats.tsx:221-222](../../src/widgets/live-stats.tsx#L221-L222) | Title: `` `Nothing to chart for ${machine.name}` `` / Sub: `Pick other charts in settings, or open the Dashboard` | 21+ / **52** | 26 / 42 | **Likely** (narrow widget card) | Title: `` `No charts for ${shortName(machine.name)}` `` (<=24) / Sub: `Change charts in settings or open Dashboard` (43 -> `Pick charts in settings or open Dashboard` 41) | Protects narrow widget cards from subtitle truncation. |
| [src/core/widget-data.ts:67](../../src/core/widget-data.ts#L67) | Title: `Background check is off` / Sub: `` `Press Return to check ${o.name} every minute` `` | 23 / 37 + name | 26 / 42 | **Yes** (if `o.name` > 5 chars) | Title: `Background check is off` / Sub: `Press Return to check every minute` (34) | Dropping repeated machine name keeps subtitle under 42 chars. |
| [src/core/widget-data.ts:69](../../src/core/widget-data.ts#L69) | Title: `` `${o.name} not checked yet` `` / Sub: `Press Return to check every minute` | 16 + name / 34 | 26 / 42 | **Yes** (if `o.name` > 10 chars) | Title: `` `${shortName(o.name, 10)} not checked yet` `` (<= 26) / Sub: *(keep)* | Uses `shortName` so title stays within 26-char widget budget. |
| [src/core/widget-data.ts:71](../../src/core/widget-data.ts#L71) | Title: `` `No recent check for ${o.name}` `` / Sub: `` `Last checked ${ago(o.now - o.at)}` `` | 20 + name / ~20 | 26 / 42 | **Yes** (if `o.name` > 6 chars) | Title: `` `${shortName(o.name, 12)} check is old` `` (<= 25) / Sub: *(keep)* | Avoids truncating the machine name on narrow widget cards. |
| [src/core/widget-data.ts:72](../../src/core/widget-data.ts#L72) | Title: `` `${o.name}: ${o.failure.title}` `` / Sub: `` `Checked ${ago(o.now - o.at)}` `` | name + 12..30 / ~16 | 26 / 42 | **Yes** | Title: `` `${shortName(o.name, 10)}: ${o.failure.title}` `` (or `o.failure.title` when >26) / Sub: *(keep)* | Keeps failure reason readable on narrow cards. |
| [src/widgets/machine-status.tsx:82-83](../../src/widgets/machine-status.tsx#L82-L83) | Title: `off ? "Background check is off" : "Nothing checked yet"` / Sub: `Press Return to check every minute` | 23 or 19 / 34 | 26 / 42 | No | *(keep)* | Fits safe widget budget cleanly. |

---

### 2.7 Tooltips (`List.Item.Accessory`, `List.Dropdown`, `Widget.Accessory`)

Budget: **55 chars** (native `.help()` wraps, kept scannable in 1–2 short lines).

| File:Line | Current text | Len | Budget | Cut off today? | Proposed text | Why |
|---|---|---|---|---|---|---|
| [src/dashboard.tsx:246](../../src/dashboard.tsx#L246) | `Switch Machine` | 14 | 55 | No | *(keep)* | Short and clear. |
| [src/processes.tsx:161](../../src/processes.tsx#L161) | `choices.length > 1 ? "Machine and Sorting" : "Sorting"` | 19 / 7 | 55 | No | *(keep)* | Clear. |
| [src/processes.tsx:61-62](../../src/processes.tsx#L61-L62) | `SORT_TITLE[key]` (`CPU`, `Memory`, `GPU`, `Disk`) | 3–6 | 55 | No | *(keep)* | Clear. |
| [src/machines.tsx:61](../../src/machines.tsx#L61) & [src/widgets/machine-status.tsx:68](../../src/widgets/machine-status.tsx#L68) | `worst.detail` / `r.note` | 21–51+ | 55 | No | *(uses shortened `problems.ts` details)* | Automatically tightened by `problems.ts` updates. |
| [src/machines.tsx:76](../../src/machines.tsx#L76) | `` `${pathText(node.path)}: slower than a direct link` `` | ~46 | 55 | No | *(keep)* | Explains why the `Relayed` tag matters. |
| [src/machines.tsx:79](../../src/machines.tsx#L79) | `Tailscale key` | 13 | 55 | No | *(keep)* | Short label for expiry tag. |
| [src/machines.tsx:112](../../src/machines.tsx#L112) | `Statglass opens with this machine` | 33 | 55 | No | *(keep)* | Clear explanation of star icon. |
| [src/widgets/live-stats.tsx:113](../../src/widgets/live-stats.tsx#L113) | `` `${machine.name}, checked ${age} by the background check, once a minute` `` | 50 + name (~60–75) | 55 | No (wraps) | `` `${machine.name}, checked ${age} (every minute)` `` (29 + name) | Cleaner, removes repeated word `"check"`. |

---

### 2.8 Detail-List Values That Read as Sentences (`detailsCard`)

Budget: **28 chars** safe target (**39 chars** hard SVG clip in `src/charts/details.ts:34`; values >= 34 chars also squeeze the left-hand title below ~21 chars).

| File:Line | Row title | Current value text | Len | Budget | Cut off today? | Proposed text | Why |
|---|---|---|---|---|---|---|---|
| [src/core/panes.ts:841](../../src/core/panes.ts#L841) | `Checked from` | `This Mac, once a minute` (previously `"This Mac, once a minute while the row…"`) | 23 | 28 | No (previously cut at 38 ch) | *(keep)* | Already shortened; leaves room for `"Checked from"`. |
| [src/core/panes.ts:828](../../src/core/panes.ts#L828) | `Not shown` | `Services of the system itself` | 29 | 28 | No | `System services` (15) | Half the length, zero loss of meaning. |
| [src/core/panes.ts:829](../../src/core/panes.ts#L829) | `Watch only` | `Starting and stopping is left to you` | 36 | 28 | Near edge (only 3 ch from clip; squeezes title) | `Manage outside Statglass` (24) | Crisp, 12 chars shorter; pairs cleanly with `Watch only`. |
| [src/parsers/ports.ts:28](../../src/parsers/ports.ts#L28) (via `panes.ts:818`) | `Not shown` | `Owners of other users' ports` | 28 | 28 | No | `Other users' port owners` (24) | Slightly tighter, active phrasing. |
| [src/parsers/ports.ts:29](../../src/parsers/ports.ts#L29) (via `panes.ts:818`) | `Not shown` | `Ports of other users' programs` | 30 | 28 | No | `Other users' ports` (18) | 12 chars shorter, same meaning. |
| [src/parsers/power-extras.ts:74](../../src/parsers/power-extras.ts#L74) (via `panes.ts:753`) | `Each process` | `Not measured on Linux` | 21 | 28 | No | *(keep)* | Clear and within budget. |
| [src/core/panes.ts:757](../../src/core/panes.ts#L757) | `Low Power Mode` | `On, slower to save energy` | 25 | 28 | No | *(keep)* | Clear and within budget. |
| [src/core/panes.ts:758](../../src/core/panes.ts#L758) | `CPU speed` | `` `Held to ${f.speedLimit}% by heat` `` | 20–21 | 28 | No | *(keep)* | Clear and within budget. |
| [src/core/panes.ts:760](../../src/core/panes.ts#L760) | `Heat` | `` `Warning level ${f.thermalWarning}, may slow down` `` | 30+ | 28 | No (30 of 39 ch) | `` `Level ${f.thermalWarning}, may slow down` `` (22) | Title is already `Heat`; dropping `"Warning"` saves 8 chars. |
| [src/core/panes.ts:765](../../src/core/panes.ts#L765) | `Slowed by heat` | `` `${f.throttled} times since it started` `` / `Never since it started` | 25 / 22 | 28 | No | *(keep)* | Clear and within budget. |
| [src/core/panes.ts:724](../../src/core/panes.ts#L724) | `No answer` | `Trying again in a minute` | 24 | 28 | No | *(keep)* | Clear and within budget. |
| [src/ui/use-pings.ts:27](../../src/ui/use-pings.ts#L27) (via `panes.ts:732`) | `<machine name>` | `Reached through another machine` | 31 | 28 | Squeezes long machine title | `Via another machine` (19) | Leaves 12 more chars for the machine name on the left. |
| [src/ui/use-pings.ts:28](../../src/ui/use-pings.ts#L28) | `<machine name>` | `IPv6 is not measured` | 20 | 28 | No | *(keep)* | Clear and within budget. |
| [src/ui/use-pings.ts:29,84](../../src/ui/use-pings.ts#L29) | `<machine name>` | `Name not found` | 14 | 28 | No | *(keep)* | Clear. |
| [src/ui/use-pings.ts:97](../../src/ui/use-pings.ts#L97) | `Internet` | `Check the ping host in the settings` | 35 | 28 | Near edge (35 of 39 ch) | `Fix address in settings` (23) | Uses `"address"` (matching renamed Dashboard setting `Address to Ping`) and fits 28-char budget. |
| [src/ui/use-pings.ts:101](../../src/ui/use-pings.ts#L101) | `Router` | `No router found` | 15 | 28 | No | *(keep)* | Short and clear. |
| [src/core/websites.ts:56-63,99-105](../../src/core/websites.ts#L56-L105) (via `panes.ts:838`) | `<site name>` | `Certificate is for another name` (31) · `` `${code}, ${ms} ms, certificate not trusted` `` (36–40+) | 31–40+ | 28 | **Yes** (`503, 10000 ms, certificate not truste…` at 40 ch; squeezes site name) | `Wrong cert name` / `Certificate mismatch` (20) · `bad certificate` / `expired certificate` (28–34 max with code + ms) | Prevents `"certificate not trusted"` from clipping at 39 chars and leaves room for the site name on the left. |
| [src/remote/tailscale.ts:125-133](../../src/remote/tailscale.ts#L125-L133) (via `panes.ts:615`) | `Path from this Mac` | `Direct, 100.100.100.100:41641` · `Relayed through SFO` · `Through a peer relay` · `Idle, no traffic lately` · `Offline` | 7–29 | 28 | Squeezes `Path from this Mac` (18 ch) when >= 28 ch | `Direct, …` · `Relayed via SFO` (15) · `Via peer relay` (14) · `Idle` (4) · `Offline` (7) | Keeps title `"Path from this Mac"` from clipping beside IPv6 or long IPv4+port endpoints. |
| [src/remote/tailscale.ts:150-153](../../src/remote/tailscale.ts#L150-L153) (via `panes.ts:616`) | `Key expires` | `Expired 16 Dec 2026` · `In 18 months, 16 Jun 2027` | 19–25 | 28 | No | *(keep)* | Fits within 28-char budget. |
| [src/parsers/services.ts:61](../../src/parsers/services.ts#L61) (via `panes.ts:825`) | `<service name>` | systemd `description` (unbounded OS string) | 6–60+ | 28 | **Yes** (long systemd descriptions clip at 39 ch) | *(OS string — expected clip in `detailsCard`)* | `detailsCard` clips OS-supplied unit descriptions gracefully at 39 chars. |
| [src/ui/history-pane.tsx:101](../../src/ui/history-pane.tsx#L101) | `None in this time` | `""` | 17 / 0 | 28 | No | *(keep)* | Clear and short. |

---

## 3. Top 5 Texts to Change First

1. **`src/ui/website-actions.tsx:22`** — `Form.TextField` `error`: `"A web address, such as example.com or https://example.com/health"` (64 chars -> `"Enter a web address"`, 19 chars; move examples into `placeholder` and `info`).
2. **`src/ui/website-actions.tsx:23`** — `Form.TextField` `error`: `` `${websiteName(url)} is already watched` `` (30+ chars, truncated today -> `"Already watched"`, 15 chars).
3. **`src/remote/target.ts:17-23`** — `validateTarget` `Form.TextField` `error`s (`"Use a host name, SSH alias or IP address, without spaces or symbols."`, 68 chars; `"Use only letters, numbers, dots, dashes and underscores."`, 56 chars; `"Put the username in its own field, not in the host."`, 51 chars -> <= 20 chars each, moving username character rules to `Username` `info`).
4. **`src/ui/machine-actions.tsx:12-20, 36, 45, 63-64`** — Failure toasts (`"The helper was not installed"` + `SAY` / `${r.title}. ${r.advice}` = 53–168 chars, truncated beside Tinycast's `Copy` button -> `"Helper not installed"` + <= 23-char `SAY` / `r.title`).
5. **`src/core/websites.ts:99-105` & `src/core/panes.ts:838` (plus `src/alerts/problems.ts:85,101`)** — Detail row & overview lines that clip mid-word today (`"503, 10000 ms, certificate not trusted"` = 40 chars -> `"bad certificate"` / `"expired certificate"`; `problems.ts` long process/disk detail + `", and N more"` = 60+ chars -> <= 38 chars).
