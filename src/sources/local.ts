// This Mac: the Swift helper, or built-in commands when the helper cannot run.
import { FrameReader } from "../core/frames";
import { type HelperFacts, parseHelper } from "../parsers/helper";
import { type MacosFacts, parseMacos } from "../parsers/macos";
import { macosScript } from "../remote/macos.sh";
import { streamLines } from "./lines";
import { type Handlers, Live, type Status } from "./live";
import type { Snapshot } from "../core/snapshot";

/** Streams are short because Tinycast never stops them when a command closes. See docs/PLAN.md. */
const HELPER_TICKS = 20;
const SCRIPT_TICKS = 15;

export type LocalOptions = {
  helper: string;
  processLimit: number;
  onSnapshot: (s: Snapshot) => void;
  onStatus: (s: Status) => void;
};

export function localSource(o: LocalOptions): Live {
  let helperFacts: HelperFacts | undefined;
  let macFacts: MacosFacts | undefined;
  let useScript = false;

  const openHelper = (on: Handlers) => {
    let seen = false;
    return streamLines(o.helper, ["streamSamples", "1000", String(HELPER_TICKS), String(o.processLimit)], undefined, {
      line: (line) => {
        const r = parseHelper(line, helperFacts);
        if (!r) return;
        seen = true;
        helperFacts = r.facts;
        on.sample(r.sample);
      },
      end: (code, stderr) => {
        // It never spoke, so it cannot run here. The built-in commands still give most readings.
        if (!seen) useScript = true;
        const advice = stderr.split("\n").pop()?.slice(0, 160) || `The helper stopped with code ${code ?? "unknown"}.`;
        on.end({ title: "Helper stopped", advice, kind: "helper", retry: true });
      },
    });
  };

  const openScript = (on: Handlers) => {
    const reader = new FrameReader();
    return streamLines("/bin/sh", ["-s"], macosScript({ ticks: SCRIPT_TICKS, intervalSec: 2 }), {
      line: (line) => {
        const frame = reader.push(line);
        if (!frame) return;
        const r = parseMacos(frame, macFacts);
        macFacts = r.facts;
        on.sample(r.sample);
      },
      end: (code, stderr) => {
        const advice = stderr.split("\n").pop()?.slice(0, 160) || `Stopped with code ${code ?? "unknown"}.`;
        on.end({ title: "Readings stopped", advice, kind: "script", retry: true });
      },
    });
  };

  return new Live({
    open: (on) => (useScript ? { ...openScript(on), ticks: SCRIPT_TICKS } : { ...openHelper(on), ticks: HELPER_TICKS }),
    stallMs: 6000,
    startMs: 15_000,
    onSnapshot: o.onSnapshot,
    onStatus: o.onStatus,
  });
}
