// Dashboard: one row per metric for this Mac or a remote machine, each with a live card.
import {
  Action,
  ActionPanel,
  Color,
  Icon,
  Keyboard,
  type LaunchProps,
  LaunchType,
  List,
  launchCommand,
  openExtensionPreferences,
  useNavigation,
} from "@raycast/api";
import { type ReactNode, useMemo, useState } from "react";
import { emptyIcon } from "./charts/notice";
import { accentOf, type Level, type Metric } from "./charts/theme";
import { PANES, PANE_TITLE, type Pane, type View, needsHelper, paneCard, paneDetails, paneValue } from "./core/panes";
import type { SortKey } from "./core/process-list";
import { valueOf } from "./core/snapshot";
import { PaneDetail } from "./ui/pane-detail";
import { useAppTraffic } from "./ui/use-app-traffic";
import { FixAction, HelperAction } from "./ui/machine-actions";
import { LOCAL, machineChoices } from "./ui/machine-dropdown";
import { MachineForm } from "./ui/machine-form";
import { type Machine, type MachineRef, nameOf, statusText, useMachine } from "./ui/use-machine";
import { useSavedMachines } from "./ui/use-saved-machines";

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
  const details = paneDetails(pane, view).map((d) => ("heading" in d ? `\n${d.heading}` : `${d.title}: ${d.text}`));
  return [card.ok ? card.value.alt : PANE_TITLE[pane], ...details].join("\n");
}

const openCommand = (name: string, context?: Record<string, string>) =>
  launchCommand({ name, type: LaunchType.UserInitiated, context });

function MoreActions({ machine, live }: { machine: MachineRef; live: Machine }) {
  return (
    <>
      <Action
        title="Refresh"
        icon={Icon.ArrowClockwise}
        shortcut={Keyboard.Shortcut.Common.Refresh}
        onAction={live.restart}
      />
      <ActionPanel.Section>
        <Action
          title="Show Machines"
          icon={Icon.HardDrive}
          shortcut={{ modifiers: ["cmd", "shift"], key: "m" }}
          onAction={() => openCommand("machines")}
        />
        {machine === "local" ? (
          <Action.Open
            title="Open Activity Monitor"
            icon={Icon.AppWindow}
            target="/System/Applications/Utilities/Activity Monitor.app"
          />
        ) : (
          <HelperAction target={machine} hello={live.hello} onDone={live.restart} />
        )}
        <Action title="Open Extension Preferences" icon={Icon.Gear} onAction={openExtensionPreferences} />
      </ActionPanel.Section>
    </>
  );
}

type Context = { machine?: string; name?: string };

export default function Dashboard({ launchContext }: LaunchProps<{ launchContext?: Context }>) {
  const { machines, save } = useSavedMachines();
  const { push } = useNavigation();
  const [chosen, setChosen] = useState(launchContext?.machine ?? LOCAL);
  // Waits for the saved list, so opening a remote machine never starts with this Mac.
  const machine: MachineRef | undefined =
    chosen === LOCAL ? LOCAL : machines && (machines.find((m) => m.id === chosen) ?? LOCAL);
  const live = useMachine(machine, { processLimit: 40 });
  const { view: latest, status, frameMs, restart } = live;
  const [selected, setSelected] = useState<Pane>("overview");
  const apps = useAppTraffic(machine === LOCAL && selected === "network", latest && valueOf(latest.snapshot.processes));
  const view = useMemo(() => latest && { ...latest, apps }, [latest, apps]);
  const fix: ReactNode = machine && machine !== LOCAL && <FixAction target={machine} status={status} />;

  const choices = machineChoices(machines, chosen, launchContext?.name);
  const dropdown =
    choices.length > 1 ? (
      <List.Dropdown tooltip="Switch Machine" value={machine === LOCAL ? LOCAL : chosen} onChange={setChosen}>
        {choices.map((c) => (
          <List.Dropdown.Item
            key={c.id}
            title={c.name}
            value={c.id}
            icon={c.id === LOCAL ? Icon.Desktop : Icon.HardDrive}
          />
        ))}
      </List.Dropdown>
    ) : undefined;

  if (!view) {
    const asks = status.kind === "approval";
    const failed = status.kind === "stale" || status.kind === "failed" ? status.problem : undefined;
    const name = machine ? nameOf(machine) : (launchContext?.name ?? "");
    const edit = machine && machine !== LOCAL && (
      <Action
        title="Edit Machine…"
        icon={Icon.Pencil}
        shortcut={Keyboard.Shortcut.Common.Edit}
        onAction={() => push(<MachineForm title={`Edit ${machine.name}`} initial={machine} onSave={save} />)}
      />
    );
    // Trying again cannot help while the name or the username is wrong.
    const wrong = /^(resolve|auth|username)$/.test(failed?.kind ?? "");
    return (
      <List isLoading={!failed && !asks} searchBarAccessory={dropdown}>
        <List.EmptyView
          icon={emptyIcon(failed ? "problem" : asks ? "approval" : "waiting")}
          title={
            asks
              ? `${name} needs your approval`
              : (failed?.title ?? `Reading ${name === "This Mac" ? "this Mac" : name}`)
          }
          description={asks ? "Tailscale asks you to confirm this connection in your browser." : failed?.advice}
          actions={
            <ActionPanel>
              {fix}
              {wrong && edit}
              <Action title="Try Again" icon={Icon.ArrowClockwise} onAction={restart} />
              <Action title="Show Machines" icon={Icon.HardDrive} onAction={() => openCommand("machines")} />
              {!wrong && edit}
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
      searchBarAccessory={dropdown}
    >
      <List.Section title={nameOf(machine ?? LOCAL)} subtitle={statusText(status)}>
        {PANES.map((pane, i) => {
          const { value, level } = paneValue(pane, view);
          const shown = pane === selected;
          const sort = SORT[pane];
          const offer =
            machine && machine !== LOCAL && live.hello?.system === "Darwin" && needsHelper(pane, view.snapshot)
              ? { machine: machine.name, update: live.hello.helper === "outdated" }
              : undefined;
          return (
            <List.Item
              key={pane}
              id={pane}
              title={PANE_TITLE[pane]}
              icon={paneIcon(pane)}
              accessories={[{ text: { value, color: LEVEL_COLOR[level] } }]}
              detail={shown ? <PaneDetail pane={pane} view={view} frameMs={frameMs} offer={offer} /> : undefined}
              actions={
                <ActionPanel>
                  {shown && fix}
                  {shown && offer && machine && machine !== LOCAL && (
                    <HelperAction target={machine} hello={live.hello} onDone={restart} />
                  )}
                  {sort && (
                    <Action
                      title="Show Processes"
                      icon={Icon.List}
                      onAction={() =>
                        openCommand("processes", { sort, machine: chosen, name: nameOf(machine ?? LOCAL) })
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
                  {shown && machine && <MoreActions machine={machine} live={live} />}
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
