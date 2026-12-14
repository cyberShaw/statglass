// Raycast widget: this Mac over the last hour, with a new reading every second while Root Search is open.
import { Action, ActionPanel, Icon, LaunchType, Widget, launchCommand } from "@raycast/api";
import { useEffect, useMemo, useState } from "react";
import { levels } from "../alerts/problems";
import { type Metric, accentOf } from "../charts/theme";
import { percent, rate } from "../core/format";
import { gpuUsage } from "../core/history";
import { type LogRow, logRow } from "../core/log";
import type { Pane } from "../core/panes";
import { HOUR_MS, type WidgetKey, hourOf, keepRow } from "../core/widget-data";
import { readJson, writeJson } from "../store/files";
import { readLog } from "../store/log-files";
import { levelText } from "../ui/launcher";
import { useMachine } from "../ui/use-machine";

const OWN = "widget-hour.json";

type Chart = { pane: Pane & Metric; title: string; key: WidgetKey; show: (v: number) => string; max?: number };
const CHARTS: Chart[] = [
  { pane: "cpu", title: "CPU", key: "cpu", show: percent, max: 100 },
  { pane: "memory", title: "Memory", key: "memory", show: percent, max: 100 },
  { pane: "gpu", title: "GPU", key: "gpu", show: percent, max: 100 },
  { pane: "network", title: "Download", key: "rx", show: rate },
];

/** The background check's log when it runs, and otherwise what this widget has noted down itself. */
function pastHour(now: number): LogRow[] {
  const log = readLog("local", now - HOUR_MS);
  const own = (readJson<LogRow[]>(OWN) ?? []).filter((r) => r.at > now - HOUR_MS);
  return log.length ? log : own;
}

export default function LiveStats() {
  const [rows] = useState(() => pastHour(Date.now()));
  const { view, status } = useMachine("local", { processLimit: 5 });
  // The first reading has no rates yet.
  const s = view?.snapshot;
  const ready = !!s?.cpu.ok;
  useEffect(() => {
    if (!ready || !s) return;
    const own = readJson<LogRow[]>(OWN) ?? [];
    const next = keepRow(own, logRow(s));
    if (next !== own) writeJson(OWN, next);
  }, [ready]);
  const failed = status.kind === "failed" || (status.kind === "stale" && !view);

  const charts = useMemo(() => {
    const now = s?.receivedAt ?? Date.now();
    const level = view && levels(view.snapshot, view.history, view.limits);
    const live: Partial<Record<WidgetKey, number>> = s ? logRow(s) : {};
    return CHARTS.flatMap((c) => {
      // A Mac without a readable GPU gets three charts.
      if (c.key === "gpu" && s && gpuUsage(s) === undefined) return [];
      const value = live[c.key];
      const problem = c.pane === "network" ? "normal" : (level?.[c.pane as "cpu"] ?? "normal");
      return [{ ...c, now, value, problem, points: hourOf(rows, c.key, now, value) }];
    });
  }, [view, rows]);

  return (
    <Widget.Charts isLoading={!ready && !failed}>
      {failed && !ready
        ? null
        : charts.map((c) => (
            <Widget.Charts.Item
              key={c.key}
              id={c.key}
              title={c.title}
              points={c.points}
              start={c.now - HOUR_MS}
              end={c.now}
              min={0}
              max={c.max}
              color={{ light: accentOf(c.pane, "light"), dark: accentOf(c.pane, "dark") }}
              accessories={c.value === undefined ? [] : [levelText(c.show(c.value), c.problem) as Widget.Accessory]}
              actions={
                <ActionPanel>
                  <Action
                    title={`Open ${c.title}`}
                    icon={Icon.Gauge}
                    onAction={() =>
                      launchCommand({
                        name: "dashboard",
                        type: LaunchType.UserInitiated,
                        context: { machine: "local", name: "This Mac", pane: c.pane },
                      })
                    }
                  />
                </ActionPanel>
              }
            />
          ))}
      <Widget.EmptyState title="This Mac could not be read" />
    </Widget.Charts>
  );
}
