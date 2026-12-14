import { describe, expect, it } from "vitest";
import { explainSshError } from "../src/remote/errors";
import { parseSshConfig } from "../src/remote/ssh-config";
import { parseTailscaleStatus, tailscaleCheckUrl } from "../src/remote/tailscale";
import { type Target, mergeDiscovered, sshArgs, validateTarget } from "../src/remote/target";

const parse = (text: string, files: Record<string, string> = {}) =>
  parseSshConfig(text, (p) => (p in files ? [files[p]] : []));

// The first-value and exclusion rules were compared with `ssh -F <file> -G <alias>` on 2026-12-14.
describe("ssh config", () => {
  it("lists real names only, and reads the common layouts", () => {
    expect(
      parse('Host a b\n  HostName=10.0.0.1\n  USER "jo"\n  Port 2222\n# Host no\nHost *.lan ?x !c\n User z'),
    ).toEqual([
      { alias: "a", hostName: "10.0.0.1", user: "jo", port: 2222 },
      { alias: "b", hostName: "10.0.0.1", user: "jo", port: 2222 },
    ]);
  });

  it("lets the first value win, wherever it comes from", () => {
    expect(parse("User top\nHost box\n User late\n Port 1\nHost box\n Port 2\n HostName h")).toEqual([
      { alias: "box", hostName: "h", user: "top", port: 1 },
    ]);
    expect(parse("Host *\n User star\nHost box\n User own")).toEqual([{ alias: "box", user: "star" }]);
    expect(parse("Host box\n User own\nHost *\n User star\n Port 5")).toEqual([{ alias: "box", user: "own", port: 5 }]);
  });

  it("respects exclusions", () => {
    expect(parse("Host a\nHost b\nHost * !a\n User x")).toEqual([{ alias: "a" }, { alias: "b", user: "x" }]);
  });

  it("keeps an include inside a Host block to that host", () => {
    expect(parse("Host a\n Include f\n Port 9\nHost b\n Port 1", { f: "User inner\nPort 7" })).toEqual([
      { alias: "a", user: "inner", port: 7 },
      { alias: "b", port: 1 },
    ]);
  });

  it("survives include loops and never applies Match settings", () => {
    expect(parse("Include me\nHost a\nMatch host a exec rm\n User evil\nHost b", { me: "Include me\nHost c" })).toEqual(
      [{ alias: "c" }, { alias: "a" }, { alias: "b" }],
    );
  });

  it("leaves out git services", () => {
    expect(parse("Host github.com\nHost work\n HostName gitlab.com\nHost real")).toEqual([{ alias: "real" }]);
  });
});

describe("tailscale", () => {
  const status = (over: object, state = "Running") =>
    JSON.stringify({
      BackendState: state,
      Self: { HostName: "me", OS: "macOS" },
      Peer: {
        k: { HostName: "Big Mac", DNSName: "big-mac.example.ts.net.", OS: "macOS", Online: true, ...over },
        p: { HostName: "phone", OS: "iOS", Online: true },
      },
    });

  it("reads machines and skips phones and this Mac", () => {
    expect(parseTailscaleStatus(status({ TailscaleIPs: ["fd7a::2", "100.64.0.2"], sshHostKeys: ["k"] }))).toEqual([
      {
        name: "big-mac",
        dnsName: "big-mac.example.ts.net",
        ip: "100.64.0.2",
        os: "macOS",
        online: true,
        tailscaleSsh: true,
      },
    ]);
  });

  it("returns nothing when it is off or the output is broken", () => {
    for (const bad of [status({}, "Stopped"), "", "{", "null", "[]", '{"BackendState":"Running","Peer":{"a":null}}'])
      expect(parseTailscaleStatus(bad)).toEqual([]);
  });

  it("only accepts Tailscale's own approval link", () => {
    expect(tailscaleCheckUrl("# visit: https://login.tailscale.com/a/l1abc\n")).toBe(
      "https://login.tailscale.com/a/l1abc",
    );
    expect(tailscaleCheckUrl("https://login.tailscale.com.evil.example/a/x")).toBeUndefined();
    expect(tailscaleCheckUrl("http://login.tailscale.com/a/x")).toBeUndefined();
  });
});

describe("targets", () => {
  const t = (over: Partial<Target>): Target => ({ id: "x", name: "x", host: "box", ...over });

  it("accepts names and addresses", () => {
    for (const host of ["box", "a.b-c.example", "10.0.0.1", "fe80::1%en0", "[2001:db8::1]"])
      expect(validateTarget(t({ host }))).toBeUndefined();
  });

  it("refuses anything that could be read as an option or a command", () => {
    for (const host of [
      "",
      "-oProxyCommand=id",
      "a b",
      "a;id",
      "$(id)",
      "`id`",
      "a\nb",
      "jo@box",
      "a/b",
      "a'b",
      "[-x]",
    ])
      expect(validateTarget(t({ host })), host).toBeTypeOf("string");
    for (const user of ["", "-l", "a@b", "a b", "a;b"]) expect(validateTarget(t({ user })), user).toBeTypeOf("string");
    for (const port of [0, 65536, 1.5, NaN]) expect(validateTarget(t({ port }))).toBeTypeOf("string");
    expect(() => sshArgs(t({ host: "-oProxyCommand=id" }), [])).toThrow();
  });

  it("builds arguments that end options before the host and keep host key checks", () => {
    const args = sshArgs(t({ user: "jo", port: 2222, host: "[2001:db8::1]" }), ["/bin/sh", "-s"]);
    expect(args.slice(-8)).toEqual(["-l", "jo", "-p", "2222", "--", "2001:db8::1", "/bin/sh", "-s"]);
    expect(args.join(" ")).not.toMatch(/StrictHostKeyChecking|UserKnownHostsFile/i);
  });

  it("suggests a machine once when both sources know it", () => {
    const peer = { name: "big-mac", dnsName: "big-mac.x.ts.net", ip: "100.64.0.2", online: true, tailscaleSsh: true };
    expect(mergeDiscovered([{ alias: "build-mac", hostName: "100.64.0.2", user: "jo" }], [peer])).toEqual([
      { id: "ssh:build-mac", name: "build-mac", host: "build-mac" },
    ]);
    expect(mergeDiscovered([{ alias: "other" }], [peer]).map((m) => m.host)).toEqual(["other", "big-mac.x.ts.net"]);
  });
});

// The first group is text captured from real failures on 2026-12-14.
it.each([
  [
    'tailscale: tailnet policy does not permit you to SSH as user "jo"\nConnection closed by 100.64.0.2 port 22',
    "username",
    false,
  ],
  [
    "# Tailscale SSH requires an additional check.\n# To authenticate, visit: https://login.tailscale.com/a/x",
    "tailscale-check",
    false,
  ],
  ["Connection timed out during banner exchange\r\nConnection to 100.64.0.2 port 22 timed out", "timeout", true],
  ["Timeout, server 100.64.0.2 not responding.", "timeout", true],
  ["ssh: connect to host 127.0.0.1 port 1: Connection refused", "refused", true],
  ["ssh: Could not resolve hostname x: nodename nor servname provided, or not known", "resolve", true],
  ["jo@box: Permission denied (publickey,password).", "auth", false],
  ["Host key verification failed.", "host-key", false],
  ["@ WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED! @\nHost key verification failed.", "host-key-changed", false],
  ["ssh: connect to host x port 22: No route to host", "network", true],
  ["something new", "unknown", true],
])("explains %j", (stderr, kind, retry) => {
  const e = explainSshError(stderr, 255);
  expect(e).toMatchObject({ kind, retry });
  expect(e.title.length).toBeLessThan(40);
  expect(e.advice.length).toBeGreaterThan(8);
});
