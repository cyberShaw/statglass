// The menu behind every Statglass item in the menu bar. The items differ only in what they say beside their icon.
import {
  Color,
  Icon,
  type Image,
  LaunchType,
  LocalStorage,
  MenuBarExtra,
  environment,
  launchCommand,
  openCommandPreferences,
} from "@raycast/api";
import { useEffect, useState } from "react";
import { levels, problems } from "../../src/alerts/problems";
import { when } from "../../src/charts/history";
import type { Level } from "../../src/charts/theme";
import { memorySize, percent, rate, storageSize, temperature, watts } from "../../src/core/format";
import { hottest } from "../../src/core/history";
import type { Pane } from "../../src/core/panes";
import { valueOf } from "../../src/core/snapshot";
import { vesselIcon } from "./icon";
import { readForMenu } from "./reading";
import { type Figure, figure, titleOf } from "./title";
import { type Target, parseMachines } from "../../src/remote/target";
import { type Latest, latest, readRemote, saveLatest } from "../../src/store/readings";
import { type Prefs, readPrefs } from "../../src/ui/prefs";

/** The background check reads remote machines every minute. Only without it does a menu have to ask them itself. */
const REMOTE_FRESH_MS = 100_000;

type Context = Record<string, string>;
const open = (name: string, context?: Context) =>
  launchCommand({ name, type: LaunchType.UserInitiated, context }).catch(() => undefined);
const openPane = (pane: Pane, machine: Context = { machine: "local", name: "This Mac" }) =>
  open("dashboard", { ...machine, pane });

const glass = (fill: number | undefined, level: Level): Image.ImageLike => ({ source: vesselIcon(fill, level) });
const COLOR: Record<Level, Color> = { normal: Color.SecondaryText, high: Color.Orange, critical: Color.Red };

type Remote = { target: Target; last?: Latest };

/** The worst thing about a remote machine, in words, or nothing. One short reading says little about load, so it is left out. */
function trouble({ last }: Remote, prefs: Prefs): { title: string; level: Level } | undefined {
  if (last?.failure) return { title: last.failure.title, level: "high" };
  return last?.snapshot && problems(last.snapshot, {}, prefs.unit, prefs.limits)[0];
}

export function StatMenu({ figures, machines }: { figures: Figure[]; machines?: boolean }) {
  const [prefs] = useState(readPrefs);
  const [local, setLocal] = useState(() => latest("local"));
  const [remotes, setRemotes] = useState<Remote[]>([]);
  const [loading, setLoading] = useState(true);
  const opened = environment.launchType === LaunchType.UserInitiated;

  useEffect(() => {
    (async () => {
      // The process list costs as much as everything else, so it is read only for an open menu.
      const reading = readForMenu(opened).then((l) => l && setLocal(l));
      const saved = parseMachines(await LocalStorage.getItem<string>("machines").catch(() => undefined));
      const known = saved.map((target): Remote => ({ target, last: latest(target.id) }));
      setRemotes(known);
      const old = opened || machines ? known.filter((r) => Date.now() - (r.last?.at ?? 0) > REMOTE_FRESH_MS) : [];
      await Promise.all([
        reading,
        ...old.map(async ({ target }) => {
          const last = saveLatest(target.id, await readRemote(target, 12_000));
          setRemotes((list) => list.map((r) => (r.target.id === target.id ? { target, last } : r)));
        }),
      ]);
    })()
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  const s = local?.snapshot;
  const history = local?.history ?? {};
  const level = s && levels(s, history, prefs.limits);
  const found = s ? problems(s, history, prefs.unit, prefs.limits) : [];
  const shown = s
    ? figures.flatMap((kind) => {
        const f = figure(kind, s, history, prefs.limits, prefs.unit);
        return f ? [{ kind, shown: f }] : [];
      })
    : [];
  const bad = remotes.filter((r) => trouble(r, prefs));
  const worst = found[0]?.title ?? (bad[0] && `${bad[0].target.name}, ${trouble(bad[0], prefs)?.title}`);
  // The glass shows the first figure that has a full mark, and turns amber or red with anything that is wrong.
  const icon = machines
    ? { source: Icon.HardDrive, ...(bad.length && { tintColor: Color.Orange }) }
    : glass(shown.find((x) => x.shown.fill !== undefined)?.shown.fill, found[0]?.level ?? "normal");
  const title = machines ? (bad.length ? `${bad.length}` : "") : titleOf(shown);

  const cpu = valueOf(s?.cpu);
  const memory = valueOf(s?.memory);
  const net = valueOf(s?.net);
  const power = valueOf(s?.power)?.systemWatts;
  const battery = valueOf(s?.battery);
  const heat = s && hottest(s, "cpu");
  const disk = s && figure("disk", s, history, prefs.limits);
  const free = s && figure("diskFree", s, history, prefs.limits);
  const gpu = s && figure("gpu", s, history, prefs.limits);
  const busiest = [...(valueOf(s?.processes) ?? [])].sort((a, b) => b.cpu - a.cpu).slice(0, 3);

  return (
    <MenuBarExtra
      icon={icon}
      title={title || undefined}
      tooltip={worst ? `Statglass: ${worst}` : "Statglass: all clear"}
      isLoading={loading}
    >
      <MenuBarExtra.Section title="This Mac">
        {found.map((p) => (
          <MenuBarExtra.Item
            key={p.subject}
            title={p.title}
            subtitle={p.detail}
            icon={{ source: Icon.ExclamationMark, tintColor: COLOR[p.level] }}
            onAction={() => openPane("overview")}
          />
        ))}
        {!s && <MenuBarExtra.Item title={local?.failure?.title ?? "Reading this Mac"} />}
        {cpu && level && (
          <MenuBarExtra.Item
            title="CPU"
            subtitle={percent(cpu.usage)}
            icon={glass(cpu.usage / 100, level.cpu)}
            onAction={() => openPane("cpu")}
          />
        )}
        {gpu && (
          <MenuBarExtra.Item
            title="GPU"
            subtitle={gpu.text}
            icon={glass(gpu.fill, gpu.level)}
            onAction={() => openPane("gpu")}
          />
        )}
        {memory && level && (
          <MenuBarExtra.Item
            title="Memory"
            subtitle={`${memorySize(memory.used)} of ${memorySize(memory.total)}`}
            icon={glass(memory.used / memory.total, level.memory)}
            onAction={() => openPane("memory")}
          />
        )}
        {disk && free && (
          <MenuBarExtra.Item
            title="Disk"
            subtitle={`${free.text} free`}
            icon={glass(disk.fill, disk.level)}
            onAction={() => openPane("disk")}
          />
        )}
        {net && (
          <MenuBarExtra.Item
            title="Network"
            subtitle={`↓ ${rate(net.rx)}  ↑ ${rate(net.tx)}`}
            icon={Icon.Network}
            onAction={() => openPane("network")}
          />
        )}
        {heat !== undefined && level && (
          <MenuBarExtra.Item
            title="Temperature"
            subtitle={temperature(heat, prefs.unit)}
            icon={glass(heat / 110, level.temperature)}
            onAction={() => openPane("sensors")}
          />
        )}
        {(battery || power !== undefined) && (
          <MenuBarExtra.Item
            title={battery ? "Battery" : "Power"}
            subtitle={[battery && percent(battery.percent), power !== undefined && watts(power)]
              .filter(Boolean)
              .join(", ")}
            icon={battery && level ? glass(battery.percent / 100, level.battery) : Icon.Bolt}
            onAction={() => openPane("power")}
          />
        )}
      </MenuBarExtra.Section>
      {busiest.length > 0 && (
        <MenuBarExtra.Section title="Using the Most CPU">
          {busiest.map((p) => (
            <MenuBarExtra.Item
              key={p.pid}
              title={p.name}
              subtitle={`${p.cpu.toFixed(1)}%`}
              onAction={() => open("processes", { sort: "cpu", machine: "local", name: "This Mac" })}
            />
          ))}
        </MenuBarExtra.Section>
      )}
      {remotes.length > 0 && (
        <MenuBarExtra.Section title="Machines">
          {remotes.map((r) => (
            <RemoteItem key={r.target.id} remote={r} prefs={prefs} loading={loading} />
          ))}
        </MenuBarExtra.Section>
      )}
      <MenuBarExtra.Section>
        <MenuBarExtra.Item
          title="Open Dashboard"
          icon={Icon.Gauge}
          shortcut={{ modifiers: ["cmd"], key: "d" }}
          onAction={() => openPane("overview")}
        />
        <MenuBarExtra.Item
          title="Show Machines"
          icon={Icon.HardDrive}
          shortcut={{ modifiers: ["cmd"], key: "m" }}
          onAction={() => open("machines")}
        />
        <MenuBarExtra.Item
          title="Change What Is Shown…"
          icon={Icon.Gear}
          onAction={openCommandPreferences}
        />
      </MenuBarExtra.Section>
    </MenuBarExtra>
  );
}

function RemoteItem({ remote, prefs, loading }: { remote: Remote; prefs: Prefs; loading: boolean }) {
  const { target, last } = remote;
  const s = last?.snapshot;
  const wrong = trouble(remote, prefs);
  const cpu = valueOf(s?.cpu)?.usage;
  const memory = valueOf(s?.memory);
  const figures = [
    cpu !== undefined && `CPU ${percent(cpu)}`,
    memory && `Memory ${percent((memory.used / memory.total) * 100)}`,
    s && `${storageSize(valueOf(s.volumes)?.find((v) => v.mount === "/")?.available ?? 0)} free`,
  ].filter((x) => x && !x.startsWith("0 B"));
  const say = wrong ? wrong.title : s ? figures.join(", ") : loading ? "Reading" : "Not read yet";
  return (
    <MenuBarExtra.Item
      title={target.name}
      subtitle={say}
      tooltip={last ? `Read at ${when(last.at, Date.now())}` : undefined}
      icon={
        wrong
          ? { source: Icon.ExclamationMark, tintColor: COLOR[wrong.level] }
          : glass(cpu === undefined ? undefined : cpu / 100, "normal")
      }
      onAction={() => openPane("overview", { machine: target.id, name: target.name })}
    />
  );
}
