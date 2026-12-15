// The Containers row's actions: logs, start, stop and restart, on this Mac or over SSH. Stopping asks first.
import { Action, ActionPanel, Alert, Color, Detail, Icon, Toast, confirmAlert, showToast } from "@raycast/api";
import { useEffect, useState } from "react";
import { type Container, type Containers, ENGINE_NAME } from "../parsers/containers";
import { type ContainerVerb, containerResult, containerScript } from "../remote/extras.sh";
import { runWithInput } from "../sources/lines";
import { runRemoteScript } from "../sources/ssh";
import { type MachineRef, nameOf } from "./use-machine";

const isUp = (c: Container) => c.state === "running" || c.state === "restarting" || c.state === "paused";

async function runVerb(machine: MachineRef, x: Containers, verb: ContainerVerb, c: Container) {
  const script = containerScript(x.engine, verb, c.id);
  const timeout = verb === "logs" ? 15_000 : 40_000;
  if (machine === "local") {
    const r = await runWithInput("/bin/sh", ["-s"], script, timeout);
    return r.timedOut ? { ok: false, text: `${ENGINE_NAME[x.engine]} did not answer` } : containerResult(r.stdout);
  }
  const out = await runRemoteScript(machine, script, timeout);
  return typeof out === "string" ? containerResult(out) : { ok: false, text: out.title };
}

const PAST: Record<Exclude<ContainerVerb, "logs">, [string, string]> = {
  start: ["Starting", "Started"],
  stop: ["Stopping", "Stopped"],
  restart: ["Restarting", "Restarted"],
};

async function change(machine: MachineRef, x: Containers, verb: Exclude<ContainerVerb, "logs">, c: Container) {
  const where = nameOf(machine);
  if (verb !== "start") {
    const ok = await confirmAlert({
      title: `${verb === "stop" ? "Stop" : "Restart"} ${c.name} on ${where}?`,
      message: "Its programs are asked to quit, and ended after 10 seconds.",
      icon: { source: Icon.Box, tintColor: Color.Red },
      primaryAction: { title: verb === "stop" ? "Stop" : "Restart", style: Alert.ActionStyle.Destructive },
    });
    if (!ok) return;
  }
  const [doing, done] = PAST[verb];
  const toast = await showToast({ style: Toast.Style.Animated, title: `${doing} ${c.name}` });
  const r = await runVerb(machine, x, verb, c);
  toast.style = r.ok ? Toast.Style.Success : Toast.Style.Failure;
  toast.title = r.ok ? `${done} ${c.name}` : `Could not ${verb} ${c.name}`;
  // The engine says why it refused in its last line.
  toast.message = r.ok ? "The list updates within a few seconds" : r.text.split("\n").pop()?.slice(0, 120);
}

function Logs({ machine, x, c }: { machine: MachineRef; x: Containers; c: Container }) {
  const [text, setText] = useState<string>();
  const read = () =>
    runVerb(machine, x, "logs", c).then((r) =>
      setText(r.text || (r.ok ? "No logs yet" : "The logs could not be read")),
    );
  useEffect(() => void read(), []);
  return (
    <Detail
      isLoading={text === undefined}
      navigationTitle={`${c.name} on ${nameOf(machine)}`}
      // The last lines, newest at the bottom, as the engine gives them.
      markdown={text === undefined ? "" : `\`\`\`\n${text.replace(/```/g, "'''")}\n\`\`\``}
      actions={
        <ActionPanel>
          <Action title="Reload" icon={Icon.ArrowClockwise} onAction={() => void read()} />
          {text && <Action.CopyToClipboard title="Copy Logs" content={text} />}
        </ActionPanel>
      }
    />
  );
}

/** Low in the menu, because Tinycast shows only its first five rows. */
export function ContainerActions({ machine, containers: x }: { machine: MachineRef; containers: Containers }) {
  if (!x.list.length) return null;
  const up = x.list.filter(isUp);
  const down = x.list.filter((c) => !isUp(c));
  return (
    <ActionPanel.Section title="Containers">
      <ActionPanel.Submenu title="Show Logs" icon={Icon.Document}>
        {x.list.map((c) => (
          <Action.Push key={c.id} title={c.name} target={<Logs machine={machine} x={x} c={c} />} />
        ))}
      </ActionPanel.Submenu>
      {up.length > 0 && (
        <ActionPanel.Submenu title="Restart Container" icon={Icon.ArrowClockwise}>
          {up.map((c) => (
            <Action key={c.id} title={c.name} onAction={() => change(machine, x, "restart", c)} />
          ))}
        </ActionPanel.Submenu>
      )}
      {up.length > 0 && (
        <ActionPanel.Submenu title="Stop Container" icon={Icon.Stop}>
          {up.map((c) => (
            <Action key={c.id} title={c.name} onAction={() => change(machine, x, "stop", c)} />
          ))}
        </ActionPanel.Submenu>
      )}
      {down.length > 0 && (
        <ActionPanel.Submenu title="Start Container" icon={Icon.Play}>
          {down.map((c) => (
            <Action key={c.id} title={c.name} onAction={() => change(machine, x, "start", c)} />
          ))}
        </ActionPanel.Submenu>
      )}
    </ActionPanel.Section>
  );
}
