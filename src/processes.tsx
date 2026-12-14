// Processes: everything running on this Mac or a remote machine, sorted by what it uses, with a way to end it.
import {
  Action,
  ActionPanel,
  Alert,
  Color,
  Icon,
  Keyboard,
  type LaunchProps,
  List,
  Toast,
  confirmAlert,
  showToast,
  useNavigation,
} from "@raycast/api";
import { useMemo, useState } from "react";
import { run } from "./core/proc";
import {
  SORT_TITLE,
  type SortKey,
  amountText,
  appBundle,
  endProcess,
  isSortKey,
  listProcesses,
} from "./core/process-list";
import { type Process, valueOf } from "./core/snapshot";
import { endRemoteProcess } from "./sources/ssh";
import { FixAction } from "./ui/machine-actions";
import { type MachineRef, nameOf, statusText, useMachine } from "./ui/use-machine";
import { useSavedMachines } from "./ui/use-saved-machines";

/** The helper's own cap. Rows on screen are fewer; a search looks through all of them. */
const READ_LIMIT = 2000;
const SHOW_LIMIT = 100;

async function end(machine: MachineRef, p: Process, force: boolean) {
  const verb = force ? "Force Quit" : "End";
  const local = machine === "local";
  const where = local ? "this Mac" : machine.name;
  const ok = await confirmAlert({
    title: `${verb} ${p.name} on ${where}?`,
    message: force
      ? `Process ${p.pid} stops at once. Unsaved work in it is lost.`
      : `Process ${p.pid} is asked to quit.${local ? " It may ask you to save first." : ""}`,
    icon: { source: Icon.XMarkCircle, tintColor: Color.Red },
    primaryAction: { title: verb, style: Alert.ActionStyle.Destructive },
  });
  if (!ok) return;
  const toast = (style: Toast.Style, title: string, message?: string) => showToast({ style, title, message });
  if (!local) await toast(Toast.Style.Animated, `Asking ${where}`);
  const result = local
    ? await endProcess((file, args) => run(file, args, 5000), p, force)
    : await endRemoteProcess(machine, p, force);
  const on = local ? "" : ` on ${where}`;
  if (typeof result !== "string") await toast(Toast.Style.Failure, result.title, result.advice);
  else if (result === "sent")
    await toast(Toast.Style.Success, force ? `Force quit ${p.name}${on}` : `Asked ${p.name}${on} to quit`);
  else if (result === "gone") await toast(Toast.Style.Success, `${p.name} had already quit`);
  else if (result === "changed")
    await toast(Toast.Style.Failure, "Nothing was ended", `Process ${p.pid} now belongs to something else`);
  else if (result === "refused")
    await toast(
      Toast.Style.Failure,
      `${local ? "macOS" : where} does not let you end ${p.name}`,
      p.user ? `It belongs to ${p.user}` : undefined,
    );
  else await toast(Toast.Style.Failure, `Could not end ${p.name}`);
}

/** One row per machine, opened on top of the list. A submenu on every row would cost far more to draw. */
function PickMachine({ onPick }: { onPick: (id: string) => void }) {
  const { machines } = useSavedMachines();
  const { pop } = useNavigation();
  const row = (id: string, title: string, icon: Icon) => (
    <List.Item
      key={id}
      title={title}
      icon={{ source: icon, tintColor: Color.SecondaryText }}
      actions={
        <ActionPanel>
          <Action
            title="Show Processes"
            icon={Icon.List}
            onAction={() => {
              onPick(id);
              pop();
            }}
          />
        </ActionPanel>
      }
    />
  );
  return (
    <List isLoading={!machines} navigationTitle="Switch Machine" searchBarPlaceholder="Search machines">
      {row("local", "This Mac", Icon.Desktop)}
      {machines?.map((m) => row(m.id, m.name, Icon.HardDrive))}
    </List>
  );
}

type RowProps = {
  p: Process;
  sort: SortKey;
  machine: MachineRef;
  paused: boolean;
  onPause: () => void;
  onSwitch?: () => void;
};

function Row({ p, sort, machine, paused, onPause, onSwitch }: RowProps) {
  // Paths on another machine lead nowhere here.
  const here = machine === "local";
  const bundle = here ? appBundle(p.path) : undefined;
  const extra: SortKey[] = sort === "cpu" ? ["memory"] : sort === "memory" ? ["cpu"] : ["cpu", "memory"];
  return (
    <List.Item
      id={String(p.pid)}
      title={p.name}
      subtitle={p.user}
      icon={bundle ? { fileIcon: bundle } : { source: Icon.Terminal, tintColor: Color.SecondaryText }}
      accessories={[
        ...extra.map((key) => ({ text: amountText(p, key), tooltip: SORT_TITLE[key] })),
        { text: { value: amountText(p, sort), color: Color.PrimaryText }, tooltip: SORT_TITLE[sort] },
      ]}
      actions={
        <ActionPanel>
          <Action
            title="End Process"
            icon={Icon.XMarkCircle}
            style={Action.Style.Destructive}
            onAction={() => end(machine, p, false)}
          />
          <Action
            title="Force Quit Process"
            icon={Icon.ExclamationMark}
            style={Action.Style.Destructive}
            shortcut={Keyboard.Shortcut.Common.Remove}
            onAction={() => end(machine, p, true)}
          />
          <ActionPanel.Section>
            <Action
              title={paused ? "Resume Updates" : "Pause Updates"}
              icon={paused ? Icon.Play : Icon.Pause}
              shortcut={{ modifiers: ["cmd", "shift"], key: "u" }}
              onAction={onPause}
            />
            {onSwitch && (
              <Action
                title="Switch Machine"
                icon={Icon.HardDrive}
                shortcut={{ modifiers: ["cmd", "shift"], key: "m" }}
                onAction={onSwitch}
              />
            )}
            <Action.CopyToClipboard
              title="Copy Process ID"
              content={String(p.pid)}
              shortcut={Keyboard.Shortcut.Common.Copy}
            />
            {p.path && (
              <Action.CopyToClipboard title="Copy Path" content={p.path} shortcut={Keyboard.Shortcut.Common.CopyPath} />
            )}
            {here && p.path && <Action.ShowInFinder path={bundle ?? p.path} />}
          </ActionPanel.Section>
        </ActionPanel>
      }
    />
  );
}

type Context = { sort?: string; machine?: string };

export default function Processes({ launchContext }: LaunchProps<{ launchContext?: Context }>) {
  const asked = isSortKey(launchContext?.sort) ? launchContext.sort : undefined;
  const [wanted, setWanted] = useState<SortKey>(asked ?? "cpu");
  const [search, setSearch] = useState("");
  const [paused, setPaused] = useState(false);
  const { machines } = useSavedMachines();
  const [chosen, setChosen] = useState(launchContext?.machine ?? "local");
  const machine: MachineRef | undefined =
    chosen === "local" ? "local" : machines && (machines.find((m) => m.id === chosen) ?? "local");
  const { view, status, hello, restart } = useMachine(machine, { processLimit: READ_LIMIT, paused });
  const { push } = useNavigation();

  // Built-in commands do not report the GPU or disk use of each process.
  const measured = machine === "local" || hello?.helper === "current";
  const keys = (Object.keys(SORT_TITLE) as SortKey[]).filter((k) => measured || k === "cpu" || k === "memory");
  const sort = keys.includes(wanted) ? wanted : "cpu";
  const all = view && valueOf(view.snapshot.processes);
  const rows = useMemo(() => listProcesses(all ?? [], sort, search, SHOW_LIMIT), [all, sort, search]);
  const note = paused ? "Paused" : statusText(status);

  const asks = !all && status.kind === "approval";
  const failed = !all && (status.kind === "failed" || status.kind === "stale") ? status.problem : undefined;
  const switchTo = machines?.length
    ? () =>
        push(
          <PickMachine
            onPick={(id) => {
              setPaused(false);
              setChosen(id);
            }}
          />,
        )
    : undefined;

  return (
    <List
      isLoading={!all && !failed && !asks}
      filtering={false}
      onSearchTextChange={setSearch}
      searchBarPlaceholder="Search by name, process ID or user"
      searchBarAccessory={
        <List.Dropdown tooltip="Sort By" value={sort} onChange={(v) => isSortKey(v) && setWanted(v)}>
          {keys.map((key) => (
            <List.Dropdown.Item key={key} title={`Sort by ${SORT_TITLE[key]}`} value={key} />
          ))}
        </List.Dropdown>
      }
    >
      <List.EmptyView
        icon={all ? Icon.MagnifyingGlass : failed ? Icon.Warning : asks ? Icon.Lock : Icon.List}
        title={
          all
            ? "No matching processes"
            : asks
              ? `${nameOf(machine ?? "local")} needs your approval`
              : (failed?.title ?? "Reading processes")
        }
        description={asks ? "Tailscale asks you to confirm this connection in your browser." : failed?.advice}
        actions={
          <ActionPanel>
            {machine && machine !== "local" && <FixAction target={machine} status={status} />}
            {!all && <Action title="Try Again" icon={Icon.ArrowClockwise} onAction={restart} />}
            {switchTo && <Action title="Switch Machine" icon={Icon.HardDrive} onAction={switchTo} />}
          </ActionPanel>
        }
      />
      {machine && (
        <List.Section
          title={nameOf(machine)}
          subtitle={[all && `${all.length} processes`, note].filter(Boolean).join(", ") || undefined}
        >
          {rows.map((p) => (
            <Row
              key={p.pid}
              p={p}
              sort={sort}
              machine={machine}
              paused={paused}
              onPause={() => setPaused((x) => !x)}
              onSwitch={switchTo}
            />
          ))}
        </List.Section>
      )}
    </List>
  );
}
