// Ends a process on this Mac or another machine, after a confirmation that names both.
import { Alert, Color, Icon, Toast, confirmAlert, showToast } from "@raycast/api";
import { run } from "../core/proc";
import { endProcess } from "../core/process-list";
import type { Process } from "../core/snapshot";
import { endRemoteProcess } from "../sources/ssh";
import type { MachineRef } from "./use-machine";

export type Ending = Pick<Process, "pid" | "name" | "user">;

export async function end(machine: MachineRef, p: Ending, force: boolean) {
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
