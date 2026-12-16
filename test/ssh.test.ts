// Runs the real remote scripts on this Mac through a stand-in for ssh, with a throwaway home folder.
import { execFileSync, spawn } from "child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "fs";
import { createHash } from "crypto";
import { tmpdir } from "os";
import { join } from "path";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { type Snapshot, valueOf } from "../src/core/snapshot";
import { type Hello, parseHello } from "../src/remote/collect.sh";
import { endScript, parseEnd } from "../src/remote/end.sh";
import { HELPER_FILE, HELPER_FOLDER, installScript } from "../src/remote/helper.sh";
import type { Status } from "../src/sources/live";
import { endRemoteProcess, installHelper, remoteSource, removeHelper } from "../src/sources/ssh";

const target = { id: "t", name: "Test", host: "test" };
const mac = process.platform === "darwin";
const HELPER = "assets/compiled_raycast_swift/StatglassHelper";
let dir: string;
let ssh: string;
const folder = () => join(dir, "home", HELPER_FOLDER);

const fake = (name: string, body: string) => {
  const path = join(dir, name);
  writeFileSync(path, `#!/bin/sh\n${body}\n`);
  chmodSync(path, 0o755);
  return path;
};

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "statglass-ssh-"));
  mkdirSync(join(dir, "home"));
  ssh = fake("ssh", `echo "Welcome to {this} machine"\nexport HOME='${join(dir, "home")}'\nexec /bin/sh -s`);
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

/** Collects readings until `count` have arrived, or the connection settles on something else. */
function watch(program: string, count: number, allProcesses = false) {
  return new Promise<{ snapshots: Snapshot[]; hello?: Hello; status: Status }>((resolve) => {
    const snapshots: Snapshot[] = [];
    let hello: Hello | undefined;
    const done = (status: Status) => {
      live.stop();
      resolve({ snapshots, hello, status });
    };
    const live = remoteSource({
      target,
      allProcesses,
      ssh: program,
      onHello: (h) => void (hello = h),
      onSnapshot: (s) => {
        snapshots.push(s);
        if (snapshots.length >= count) done({ kind: "live" });
      },
      onStatus: (s) => {
        if (s.kind === "failed" || s.kind === "approval" || (s.kind === "stale" && s.problem)) done(s);
      },
    });
    live.start();
  });
}

describe("what goes wrong", () => {
  it("says what to fix", async () => {
    const r = await watch(fake("denied", "echo 'me@test: Permission denied (publickey).' >&2; exit 255"), 1);
    expect(r.status).toMatchObject({ kind: "failed", problem: { kind: "auth" } });
  });
  it("hands over the approval link while ssh still waits", async () => {
    const r = await watch(fake("check", "echo 'visit: https://login.tailscale.com/a/l1b2c3' >&2; exec sleep 20"), 1);
    expect(r.status).toEqual({ kind: "approval", url: "https://login.tailscale.com/a/l1b2c3" });
  });
  it("names a system it cannot read", async () => {
    const r = await watch(fake("bsd", "echo '@@system FreeBSD none'"), 1);
    expect(r.status).toMatchObject({ kind: "failed", problem: { title: "FreeBSD is not supported yet" } });
  });
  it("recognizes Windows", async () => {
    const r = await watch(fake("win", "echo 'The system cannot find the path specified.' >&2; exit 1"), 1);
    expect(r.status).toMatchObject({ kind: "failed", problem: { title: "Windows is not supported yet" } });
  });
  it("only trusts its own first line", () => {
    expect(parseHello("@@system Darwin current")).toEqual({ system: "Darwin", helper: "current" });
    expect(parseHello("@@system Darwin")).toBeUndefined();
  });
  it("passes a connection problem on when ending a process", async () => {
    const r = await endRemoteProcess(
      target,
      { pid: 5, name: "x" },
      false,
      fake("off", "echo 'ssh: connect to host test port 22: Connection refused' >&2; exit 255"),
    );
    expect(r).toMatchObject({ kind: "refused", title: "SSH connection refused" });
  });
});

describe("ending a process", () => {
  it("never puts the name itself into the script", () => {
    const script = endScript({ pid: 42, name: "'; rm -rf ~ #é" }, false)!;
    expect(script).not.toContain("rm -rf");
    expect(script).toContain("\\303\\251");
  });
  it("refuses IDs that reach more than one process", () => {
    for (const pid of [0, 1, -1, 1.5, NaN]) expect(endScript({ pid, name: "x" }, true)).toBeUndefined();
  });
  it("reads only its own answer", () => {
    expect(parseEnd("Welcome\n@@end-process sent\n")).toBe("sent");
    expect(parseEnd("sent")).toBe("failed");
  });
  it.skipIf(!mac)(
    "ends the right one, and nothing when the name differs",
    async () => {
      const child = spawn("/bin/sleep", ["60"]);
      const closed = new Promise((r) => child.on("close", (_, signal) => r(signal)));
      const pid = child.pid!;
      expect(await endRemoteProcess(target, { pid, name: "Mail" }, true, ssh)).toBe("changed");
      expect(child.exitCode).toBeNull();
      expect(await endRemoteProcess(target, { pid, name: "sleep" }, false, ssh)).toBe("sent");
      expect(await closed).toBe("SIGTERM");
      expect(await endRemoteProcess(target, { pid, name: "sleep" }, false, ssh)).toBe("gone");
      const system = Number(execFileSync("/usr/bin/pgrep", ["-x", "-o", "logd"], { encoding: "utf8" }));
      expect(await endRemoteProcess(target, { pid: system, name: "logd" }, false, ssh)).toBe("refused");
    },
    20_000,
  );
});

describe.skipIf(!mac)("a Mac without the helper", () => {
  it("is read with built-in commands, without the monitor itself", async () => {
    const { snapshots, hello } = await watch(ssh, 2, true);
    expect(hello).toEqual({ system: "Darwin", helper: "none" });
    const s = snapshots[1];
    expect(valueOf(s.cpu)).toBeDefined();
    expect(valueOf(s.net)).toBeDefined();
    const all = valueOf(s.processes)!;
    expect(all.length).toBeGreaterThan(60);
    expect(all.filter((p) => /^(iostat|awk|ioreg|vm_stat|netstat)$/.test(p.name))).toEqual([]);
  }, 20_000);
});

describe.skipIf(!mac || !existsSync(HELPER))("the helper on a Mac", () => {
  // One failure must not leave a helper behind for the next test.
  afterEach(() => rmSync(folder(), { recursive: true, force: true }));
  const bytes = () => readFileSync(HELPER);
  const good = () => ({
    base64: bytes().toString("base64"),
    sha256: createHash("sha256").update(bytes()).digest("hex"),
  });

  it("is installed, used and removed again", async () => {
    expect(await installHelper(target, good(), ssh)).toBe("installed");
    expect(readdirSync(folder())).toEqual([HELPER_FILE]);
    const { snapshots, hello } = await watch(ssh, 2);
    expect(hello?.helper).toBe("current");
    // A reading, not temperatures: virtual Macs, such as CI runners, have no sensors.
    expect(valueOf(snapshots[1].cpu)).toBeDefined();
    expect(await removeHelper(target, ssh)).toBe("removed");
    expect(existsSync(folder())).toBe(false);
  }, 60_000);

  it("leaves nothing behind when the copy is damaged or cannot run", async () => {
    expect(await installHelper(target, { ...good(), sha256: "0".repeat(64) }, ssh)).toBe("damaged");
    const text = Buffer.from("#!/bin/sh\nexit 1\n");
    const broken = { base64: text.toString("base64"), sha256: createHash("sha256").update(text).digest("hex") };
    expect(await installHelper(target, broken, ssh)).toBe("cannot-run");
    expect(readdirSync(folder())).toEqual([]);
    expect(() => installScript("not base64!", good().sha256)).toThrow();
  }, 30_000);

  it("offers an update for an old one, and falls back when the helper cannot run", async () => {
    mkdirSync(folder(), { recursive: true });
    writeFileSync(join(folder(), "StatglassHelper-0"), "");
    expect((await watch(ssh, 1)).hello?.helper).toBe("outdated");
    writeFileSync(join(folder(), HELPER_FILE), "#!/bin/sh\nexit 3\n");
    chmodSync(join(folder(), HELPER_FILE), 0o755);
    const { snapshots, hello } = await watch(ssh, 1);
    expect(hello?.helper).toBe("none");
    expect(snapshots).toHaveLength(1);
  }, 30_000);
});
