import { describe, expect, it } from "vitest";
import {
  type PingTrack,
  addPing,
  answered,
  canPing,
  parsePing,
  parseRoute,
  parseSshRoute,
  pingArgs,
  pingState,
  pingStats,
} from "../src/core/pings";
import { countryName, curlArgs, isFresh, parseAnswer } from "../src/core/public-ip";

const track = (...values: (number | "lost")[]): PingTrack => {
  const t: PingTrack = { id: "x", name: "x", points: [] };
  values.forEach((v, i) => addPing(t, 1000 * (i + 1), v));
  return t;
};

describe("ping", () => {
  it("reads macOS's lines", () => {
    expect(parsePing("64 bytes from 1.1.1.1: icmp_seq=0 ttl=59 time=13.027 ms")).toBe(13.027);
    expect(parsePing("64 bytes from 1.1.1.1: icmp_seq=0 ttl=59 time=14.1 ms (DUP!)")).toBeUndefined();
    expect(parsePing("Request timeout for icmp_seq 0")).toBe("lost");
    expect(parsePing("PING 1.1.1.1 (1.1.1.1): 56 data bytes")).toBeUndefined();
    expect(parsePing("round-trip min/avg/max/stddev = 13.027/13.427/13.995/0.356 ms")).toBeUndefined();
  });
  it("never lets a host become an option", () => {
    expect(canPing("-f")).toBe(false);
    expect(canPing("a b")).toBe(false);
    expect(canPing("fe80::1")).toBe(false);
    expect(canPing("box.local")).toBe(true);
    expect(pingArgs("box", 1).slice(-1)).toEqual(["box"]);
  });
  it("sums up what answered", () => {
    const s = pingStats(track(10, 12, "lost", 50))!;
    expect(s).toMatchObject({ ms: 12, slowest: 50, loss: 25, count: 4 });
    expect(s.jitter).toBeCloseTo(20);
    expect(pingStats(track())).toBeUndefined();
  });
  it("warns about loss only once there is enough to go by", () => {
    expect(pingState(pingStats(track(10, "lost", 10)))).toBe("fine");
    expect(pingState(pingStats(track("lost", "lost", "lost")))).toBe("silent");
    const some = Array.from({ length: 20 }, () => 10);
    expect(pingState(pingStats(track(...some, "lost")))).toBe("fine");
    expect(pingState(pingStats(track(...some, "lost", "lost")))).toBe("losing");
  });
  it("breaks the line where an answer was lost", () => {
    expect(answered(track(1, 2, "lost", 3, 4, "lost", 5)).map((r) => r.length)).toEqual([2, 2]);
  });
  it("drops old points", () => {
    const t = track(1, 2);
    addPing(t, 500_000, 3);
    expect(t.points).toEqual([{ at: 500_000, value: 3 }]);
  });
  it("finds the router and the way to a machine", () => {
    expect(parseRoute("    gateway: 10.20.30.1\n  interface: en0\n")).toEqual({
      gateway: "10.20.30.1",
      iface: "en0",
    });
    expect(parseRoute("  interface: utun4\n")).toEqual({ gateway: undefined, iface: "utun4" });
    expect(parseSshRoute("user a\nhostname 100.64.0.2\nproxyjump none\n")).toEqual({ host: "100.64.0.2", via: false });
    expect(parseSshRoute("hostname box\nproxyjump gate\n").via).toBe(true);
  });
});

describe("public address", () => {
  it("reads both services and nothing else", () => {
    expect(parseAnswer("fl=1\nip=203.0.113.9\nloc=IN\n", 4)).toEqual({ ip: "203.0.113.9", country: "IN" });
    expect(parseAnswer("2001:db8::1\n", 6)).toEqual({ ip: "2001:db8::1", country: undefined });
    expect(parseAnswer("<html>Sign in to Wi-Fi</html>", 4)).toEqual({});
    expect(parseAnswer("", 4)).toEqual({});
    expect(countryName("IN")).toBe("India");
  });
  it("sends nothing about the user", () => {
    const args = curlArgs("ipify", 4);
    expect(args[args.indexOf("-A") + 1]).toBe("");
    expect(args).toContain("=https");
  });
  it("asks again after a while or on another network", () => {
    const p = { service: "ipify" as const, at: 1000, network: "a", v4: "203.0.113.9" };
    expect(isFresh(p, "ipify", "a", 60_000)).toBe(true);
    expect(isFresh(p, "ipify", "b", 60_000)).toBe(false);
    expect(isFresh(p, "cloudflare", "a", 60_000)).toBe(false);
    expect(isFresh(p, "ipify", "a", 20 * 60_000)).toBe(false);
    expect(isFresh(undefined, "ipify", "a", 0)).toBe(false);
  });
});
