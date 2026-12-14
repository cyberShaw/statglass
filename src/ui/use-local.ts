import { environment, getPreferenceValues } from "@raycast/api";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type History, record } from "../core/history";
import { type View, newScales, updateScales } from "../core/panes";
import { valueOf } from "../core/snapshot";
import type { Live, Status } from "../sources/live";
import { localSource } from "../sources/local";
import { HELPER } from "./helper";

type Motion = "smooth" | "balanced" | "off";
type Prefs = { motion?: Motion; temperatureUnit?: "c" | "f" };

/** How far charts run behind, so the next reading is known before it slides into view. */
const LAG_MS = 1200;

export type Machine = {
  /** Undefined until the first reading. */
  view?: View;
  status: Status;
  /** Time between chart redraws in ms, or undefined when motion is off. */
  frameMs?: number;
  restart: () => void;
};

/** Live readings from this Mac for as long as the component is on screen. `paused` freezes what is shown. */
export function useLocal(processLimit: number, paused = false): Machine {
  const prefs = useMemo(() => getPreferenceValues<Prefs>(), []);
  const [view, setView] = useState<View>();
  const [status, setStatus] = useState<Status>({ kind: "connecting" });
  const source = useRef<Live>(undefined);
  const hold = useRef(paused);
  hold.current = paused;

  useEffect(() => {
    let history: History = {};
    const scales = newScales();
    const live = localSource({
      helper: HELPER,
      processLimit,
      onSnapshot: (snapshot) => {
        history = record(history, snapshot);
        updateScales(scales, history, snapshot.receivedAt);
        if (hold.current) return;
        setView({
          snapshot,
          history,
          scales,
          appearance: environment.appearance === "light" ? "light" : "dark",
          unit: prefs.temperatureUnit === "f" ? "f" : "c",
          lagMs: prefs.motion === "off" ? 0 : LAG_MS,
        });
      },
      onStatus: setStatus,
    });
    source.current = live;
    live.start();
    // Tinycast skips this when a command closes, which is why streams are short (docs/PLAN.md).
    return () => live.stop();
  }, [processLimit]);

  const battery = view && valueOf(view.snapshot.battery);
  const draining = battery && !battery.onAc;
  const frameMs = prefs.motion === "off" ? undefined : prefs.motion === "balanced" || draining ? 16 : 8;
  const restart = useCallback(() => source.current?.restart(), []);
  return { view, status, frameMs, restart };
}

/** What to say beside the machine's name. */
export function statusText(s: Status, now: number): string | undefined {
  switch (s.kind) {
    case "connecting":
      return "Starting";
    case "live":
      return undefined;
    case "approval":
      return "Waiting for your approval";
    case "stale":
      return s.since
        ? `No readings for ${Math.max(1, Math.round((now - s.since) / 1000))} s`
        : (s.problem?.title ?? "Trying again");
    case "failed":
      return s.problem.title;
  }
}
