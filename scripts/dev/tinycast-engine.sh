#!/bin/sh
# Runs a command of build-tinycast on Tinycast's real engine, without its window.
# Usage: scripts/dev/tinycast-engine.sh <scratch folder> <command> [settle ms]
# Environment: EXT_TEST_STORAGE (the saved machines as JSON), EXT_TEST_CONTEXT ("machine=local,name=This Mac,pane=history"),
# EXT_TEST_PREFS (JSON), EXT_TEST_SUPPORT (folder for history files).
# For check-problems, turn every "alert-…" setting off in EXT_TEST_PREFS, or it sends real notifications.
set -eu
root=$(cd "$(dirname "$0")/../.." && pwd)
work=$1
bin="$work/tmp/tinycast-harness/ExtensionTests"
if [ ! -x "$bin" ]; then
  mkdir -p "$work/tmp"
  # The original is read-only for us, so this works on a copy.
  cp -R ${TINYCAST_SRC:-../tinycast} "$work/tc"
  (cd "$work/tc" && patch -p1 -s < "$root/scripts/dev/tinycast-harness.patch")
  # It reports a timeout, but leaves the compiled program behind.
  (cd "$work/tc" && TMPDIR="$work/tmp" TINYCAST_TEST_TIMEOUT=1 bash Scripts/run-tests.sh ExtensionTests >/dev/null 2>&1) || true
fi
cd "$work/tc" && EXT_TEST_SETTLE_MS="${3:-10000}" "$bin" "$root/build-tinycast" "$2"
