// One reading of this Mac for all menu bar items.
import { record } from "../../src/core/history";
import { readJson, writeJson } from "../../src/store/files";
import { type Latest, latest, readLocal, saveLatest } from "../../src/store/readings";

/** Menu bar items refresh together. Whoever comes first reads, and the others use that. */
const SHARE_MS = 6000;

export async function readForMenu(withProcesses: boolean): Promise<Latest | undefined> {
  const fresh = () => {
    const l = latest("local");
    return l?.snapshot && Date.now() - l.at < SHARE_MS && (!withProcesses || l.snapshot.processes.ok) ? l : undefined;
  };
  const known = fresh();
  if (known) return known;
  const claim = readJson<{ at: number }>("reading.json");
  if (claim && Date.now() - claim.at < 2500 && !withProcesses) {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    const shared = fresh();
    if (shared) return shared;
  }
  writeJson("reading.json", { at: Date.now() });
  const outcome = await readLocal("menu", withProcesses ? 40 : 0, 90_000);
  const history = "snapshot" in outcome ? record(latest("local")?.history ?? {}, outcome.snapshot) : undefined;
  return saveLatest("local", outcome, history);
}
