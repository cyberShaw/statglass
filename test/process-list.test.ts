import { describe, expect, it } from "vitest";
import { appBundle, endProcess, listProcesses } from "../src/core/process-list";

const list = [
  { pid: 10, name: "Safari", user: "me", cpu: 5, memory: 900 },
  { pid: 11, name: "kernel_task", user: "root", cpu: 50, memory: 100, diskRead: 5, diskWrite: 5 },
  { pid: 12, name: "node", user: "me", cpu: 1, memory: 300, gpu: 3 },
];

describe("process list", () => {
  it("sorts by any measure", () => {
    expect(listProcesses(list, "cpu", "", 9).map((p) => p.pid)).toEqual([11, 10, 12]);
    expect(listProcesses(list, "memory", "", 2).map((p) => p.pid)).toEqual([10, 12]);
    expect(listProcesses(list, "disk", "", 1)[0].pid).toBe(11);
    expect(listProcesses(list, "gpu", "", 1)[0].pid).toBe(12);
  });
  it("searches name, ID and user together", () => {
    expect(listProcesses(list, "cpu", "ME 12", 9).map((p) => p.pid)).toEqual([12]);
  });
  it("finds the outermost app", () => {
    expect(appBundle("/Applications/A.app/Contents/Frameworks/B.app/Contents/MacOS/B")).toBe("/Applications/A.app");
    expect(appBundle("/usr/bin/apple")).toBeUndefined();
  });
});

describe("ending a process", () => {
  const fake = (name: string, kill = { code: 0, stderr: "" }) => {
    const calls: string[][] = [];
    const run = async (file: string, args: string[]) => {
      calls.push([file, ...args]);
      return file === "/bin/ps" ? { code: 0, stdout: name ? `${name}\n` : "", stderr: "" } : { stdout: "", ...kill };
    };
    return { run, calls };
  };
  it("asks first, forces only when told", async () => {
    const a = fake("node");
    expect(await endProcess(a.run, list[2], false)).toBe("sent");
    expect(a.calls[1]).toEqual(["/bin/kill", "-TERM", "12"]);
    const b = fake("node");
    await endProcess(b.run, list[2], true);
    expect(b.calls[1]).toEqual(["/bin/kill", "-KILL", "12"]);
  });
  it("never touches an ID that now belongs to something else", async () => {
    const a = fake("Mail");
    expect(await endProcess(a.run, list[2], true)).toBe("changed");
    expect(a.calls).toHaveLength(1);
  });
  it("refuses IDs that would reach more than one process", async () => {
    for (const pid of [0, 1, -1, 1.5, NaN]) {
      const a = fake("node");
      expect(await endProcess(a.run, { pid, name: "node" }, true)).toBe("refused");
      expect(a.calls).toHaveLength(0);
    }
  });
  it("explains refusals", async () => {
    expect(await endProcess(fake("").run, list[2], false)).toBe("gone");
    const denied = fake("kernel_task", { code: 1, stderr: "kill: 11: Operation not permitted" });
    expect(await endProcess(denied.run, list[1], false)).toBe("refused");
  });
});
