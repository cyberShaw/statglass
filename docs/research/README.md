# Research, 2026-12-14

Written by Gemini 4 Hydrogen workers, read-only, from the repos named in each report. Line numbers refer to those commits.

- `stats-a.md`: Stats, CPU / GPU / RAM / Disk modules (commit `aa82414b`)
- `stats-b.md`: Stats, Net / Sensors / Battery / Bluetooth / Clock / Remote modules (same commit)
- `raycast-ext.md`: System Monitor (`81c92061`) and Lemniscate (`e38232e7`)
- `market.md`: Raycast Store scan, API and Store rules, SSH monitoring tools

Corrections made after checking:

- `stats-a.md` named the disk write key `Bytes (Written)`. The real `ioreg` key is `Bytes (Write)`. Fixed in place.
- `stats-a.md` says per-core load needs a native helper. On the local Mac, `os.cpus()` gives it in both launchers.
- `raycast-ext.md` suggests the temperature helper may fail on M5. Built from source, it read 24 die sensors on this M5.
