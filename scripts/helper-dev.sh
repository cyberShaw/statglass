#!/bin/sh
# Builds the Swift helper in seconds, without Raycast's macros, to check readings while working on it.
# Usage: scripts/helper-dev.sh <output file>, then: <output file> <interval ms> <ticks> <process limit>
set -eu
root=$(cd "$(dirname "$0")/.." && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cp "$root"/swift/StatglassHelper/Sources/StatglassHelper/*.swift "$work"
sed -i '' -e '/import RaycastSwiftMacros/d' -e 's/@raycast //' "$work/Export.swift"
cat > "$work/main.swift" <<'SWIFT'
let a = CommandLine.arguments.dropFirst().compactMap { Int($0) }
if a.count == 3 { _ = streamSamples(intervalMs: a[0], ticks: a[1], processLimit: a[2]) } else { print(sampleOnce(processLimit: 40)) }
SWIFT
swiftc -swift-version 6 -O -target "$(uname -m)-apple-macos13.0" "$work"/*.swift -o "$1"
