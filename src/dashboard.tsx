// Dashboard: one row per metric for this Mac, each with a live card.
import {
  Action,
  ActionPanel,
  Color,
  Icon,
  Keyboard,
  LaunchType,
  List,
  launchCommand,
  openExtensionPreferences,
} from "@raycast/api";
import { useMemo, useState } from "react";
import { accentOf, type Level, type Metric } from "./charts/theme";
import { PANES, PANE_TITLE, type Pane, type View, paneCard, paneDetails, paneValue } from "./core/panes";
import type { SortKey } from "./core/process-list";
import { valueOf } from "./core/snapshot";
import { PaneDetail } from "./ui/pane-detail";
import { useAppTraffic } from "./ui/use-app-traffic";
import { statusText, useLocal } from "./ui/use-local";

const ICON: Record<Pane, { icon: Icon; metric?: Metric }> = {
  overview: { icon: Icon.Gauge },
  cpu: { icon: Icon.ComputerChip, metric: "cpu" },
  gpu: { icon: Icon.Monitor, metric: "gpu" },
  memory: { icon: Icon.MemoryChip, metric: "memory" },
  disk: { icon: Icon.HardDrive, metric: "disk" },
  network: { icon: Icon.Network, metric: "network" },
  power: { icon: Icon.Bolt },
  sensors: { icon: Icon.Temperature },
  system: { icon: Icon.Desktop },
};
const SORT: Partial<Record<Pane, SortKey>> = {
  overview: "cpu",
  cpu: "cpu",
  gpu: "gpu",
  memory: "memory",
  disk: "disk",
};
const LEVEL_COLOR: Record<Level, Color> = {
  normal: Color.SecondaryText,
  high: Color.Orange,
  critical: Color.Red,
};
const paneIcon = (pane: Pane) => {
  const { icon, metric } = ICON[pane];
  const tintColor = metric ? { light: accentOf(metric, "light"), dark: accentOf(metric, "dark") } : Color.SecondaryText;
  return { source: icon, tintColor };
};

/** The pane in words, for pasting into a message. */
function paneText(pane: Pane, view: View): string {
  const card = paneCard(pane, view);
  const details = paneDetails(pane, view).flatMap((d) => (d === "line" ? [] : [`${d.title}: ${d.text}`]));
  return [card.ok ? card.value.alt : PANE_TITLE[pane], ...details].join("\n");
}

function MoreActions({ onRefresh }: { onRefresh: () => void }) {
  return (
    <>
      <Action
        title="Refresh"
        icon={Icon.ArrowClockwise}
        shortcut={Keyboard.Shortcut.Common.Refresh}
        onAction={onRefresh}
      />
      <ActionPanel.Section>
        <Action.Open
          title="Open Activity Monitor"
          icon={Icon.AppWindow}
          target="/System/Applications/Utilities/Activity Monitor.app"
        />
        <Action title="Open Extension Preferences" icon={Icon.Gear} onAction={openExtensionPreferences} />
      </ActionPanel.Section>
    </>
  );
}

export default function Dashboard() {
  const { view: latest, status, frameMs, restart } = useLocal(40);
  const [selected, setSelected] = useState<Pane>("overview");
  const apps = useAppTraffic(selected === "network", latest && valueOf(latest.snapshot.processes));
  const view = useMemo(() => latest && { ...latest, apps }, [latest, apps]);

  if (!view) {
    const failed = status.kind === "stale" || status.kind === "failed" ? status.problem : undefined;
    return (
      <List isLoading={!failed}>
        <List.EmptyView
          icon={failed ? Icon.Warning : Icon.Gauge}
          title={failed?.title ?? "Reading this Mac"}
          description={failed?.advice}
          actions={
            <ActionPanel>
              <Action title="Try Again" icon={Icon.ArrowClockwise} onAction={restart} />
            </ActionPanel>
          }
        />
      </List>
    );
  }

  return (
    <List
      isShowingDetail
      selectedItemId={selected}
      onSelectionChange={(id) => id && setSelected(id as Pane)}
      searchBarPlaceholder="Search metrics"
    >
      <List.Section title="This Mac" subtitle={statusText(status, Date.now())}>
        {PANES.map((pane, i) => {
          const { value, level } = paneValue(pane, view);
          const shown = pane === selected;
          const sort = SORT[pane];
          return (
            <List.Item
              key={pane}
              id={pane}
              title={PANE_TITLE[pane]}
              icon={paneIcon(pane)}
              accessories={[{ text: { value, color: LEVEL_COLOR[level] } }]}
              detail={shown ? <PaneDetail pane={pane} view={view} frameMs={frameMs} /> : undefined}
              actions={
                <ActionPanel>
                  {sort && (
                    <Action
                      title="Show Processes"
                      icon={Icon.List}
                      onAction={() =>
                        launchCommand({ name: "processes", type: LaunchType.UserInitiated, context: { sort } })
                      }
                    />
                  )}
                  {(shown || !sort) && (
                    <Action.CopyToClipboard
                      title={`Copy ${PANE_TITLE[pane]} Readings`}
                      content={paneText(pane, view)}
                      shortcut={Keyboard.Shortcut.Common.Copy}
                    />
                  )}
                  {/* Tinycast rebuilds every row for each chart frame, so only the selected one carries all its actions. */}
                  {shown && <MoreActions onRefresh={restart} />}
                </ActionPanel>
              }
              keywords={i === 0 ? ["status", "problems"] : undefined}
            />
          );
        })}
      </List.Section>
    </List>
  );
}
