// Processes: everything running on this Mac, sorted by what it uses, with a way to end it.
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
import { statusText, useLocal } from "./ui/use-local";

/** The helper's own cap. Rows on screen are fewer; a search looks through all of them. */
const READ_LIMIT = 2000;
const SHOW_LIMIT = 100;

async function end(p: Process, force: boolean) {
  const verb = force ? "Force Quit" : "End";
  const ok = await confirmAlert({
    title: `${verb} ${p.name} on this Mac?`,
    message: force
      ? `Process ${p.pid} stops at once. Unsaved work in it is lost.`
      : `Process ${p.pid} is asked to quit. It may ask you to save first.`,
    icon: { source: Icon.XMarkCircle, tintColor: Color.Red },
    primaryAction: { title: verb, style: Alert.ActionStyle.Destructive },
  });
  if (!ok) return;
  const result = await endProcess((file, args) => run(file, args, 5000), p, force);
  const toast = (style: Toast.Style, title: string, message?: string) => showToast({ style, title, message });
  if (result === "sent") await toast(Toast.Style.Success, force ? `Force quit ${p.name}` : `Asked ${p.name} to quit`);
  else if (result === "gone") await toast(Toast.Style.Success, `${p.name} had already quit`);
  else if (result === "changed")
    await toast(Toast.Style.Failure, "Nothing was ended", `Process ${p.pid} now belongs to something else`);
  else if (result === "refused")
    await toast(
      Toast.Style.Failure,
      `macOS does not let you end ${p.name}`,
      p.user ? `It belongs to ${p.user}` : undefined,
    );
  else await toast(Toast.Style.Failure, `Could not end ${p.name}`);
}

function Row({ p, sort, paused, onPause }: { p: Process; sort: SortKey; paused: boolean; onPause: () => void }) {
  const bundle = appBundle(p.path);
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
            onAction={() => end(p, false)}
          />
          <Action
            title="Force Quit Process"
            icon={Icon.ExclamationMark}
            style={Action.Style.Destructive}
            shortcut={Keyboard.Shortcut.Common.Remove}
            onAction={() => end(p, true)}
          />
          <ActionPanel.Section>
            <Action
              title={paused ? "Resume Updates" : "Pause Updates"}
              icon={paused ? Icon.Play : Icon.Pause}
              shortcut={{ modifiers: ["cmd", "shift"], key: "u" }}
              onAction={onPause}
            />
            <Action.CopyToClipboard
              title="Copy Process ID"
              content={String(p.pid)}
              shortcut={Keyboard.Shortcut.Common.Copy}
            />
            {p.path && (
              <Action.CopyToClipboard title="Copy Path" content={p.path} shortcut={Keyboard.Shortcut.Common.CopyPath} />
            )}
            {p.path && <Action.ShowInFinder path={bundle ?? p.path} />}
          </ActionPanel.Section>
        </ActionPanel>
      }
    />
  );
}

export default function Processes({ launchContext }: LaunchProps<{ launchContext?: { sort?: string } }>) {
  const asked = isSortKey(launchContext?.sort) ? launchContext.sort : undefined;
  const [sort, setSort] = useState<SortKey>(asked ?? "cpu");
  const [search, setSearch] = useState("");
  const [paused, setPaused] = useState(false);
  const { view, status } = useLocal(READ_LIMIT, paused);
  const all = view && valueOf(view.snapshot.processes);
  const rows = useMemo(() => listProcesses(all ?? [], sort, search, SHOW_LIMIT), [all, sort, search]);
  const note = paused ? "Paused" : statusText(status, Date.now());

  return (
    <List
      isLoading={!all}
      filtering={false}
      onSearchTextChange={setSearch}
      searchBarPlaceholder="Search by name, process ID or user"
      searchBarAccessory={
        <List.Dropdown tooltip="Sort By" value={sort} onChange={(v) => isSortKey(v) && setSort(v)}>
          {(Object.keys(SORT_TITLE) as SortKey[]).map((key) => (
            <List.Dropdown.Item key={key} title={`Sort by ${SORT_TITLE[key]}`} value={key} />
          ))}
        </List.Dropdown>
      }
    >
      <List.EmptyView
        icon={all ? Icon.MagnifyingGlass : Icon.List}
        title={all ? "No matching processes" : "Reading processes"}
      />
      <List.Section
        title="This Mac"
        subtitle={[all && `${all.length} processes`, note].filter(Boolean).join(", ") || undefined}
      >
        {rows.map((p) => (
          <Row key={p.pid} p={p} sort={sort} paused={paused} onPause={() => setPaused((x) => !x)} />
        ))}
      </List.Section>
    </List>
  );
}
