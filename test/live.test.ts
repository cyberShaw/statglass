import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptySample } from "../src/core/snapshot";
import { type Handlers, Live, type Status, type Trouble } from "../src/sources/live";

const lost: Trouble = { title: "Lost", advice: "", kind: "network", retry: true };

function setup(ticks = 5) {
  const open: (Handlers & { stopped: boolean })[] = [];
  const statuses: Status[] = [];
  let snapshots = 0;
  const live = new Live({
    open: (on) => {
      const c = { ...on, stopped: false };
      open.push(c);
      return { stop: () => void (c.stopped = true), ticks };
    },
    stallMs: 4000,
    startMs: 20_000,
    onSnapshot: () => void snapshots++,
    onStatus: (s) => void statuses.push(s),
  });
  const send = (i: number) => open[i].sample(emptySample(Date.now()));
  return { live, open, statuses, send, kinds: () => statuses.map((s) => s.kind), count: () => snapshots };
}

beforeEach(() => void vi.useFakeTimers({ now: 1_000_000 }));
afterEach(() => void vi.useRealTimers());

describe("live connection", () => {
  it("renews one tick early and switches on the new stream's first sample", () => {
    const t = setup(3);
    t.live.start();
    t.send(0);
    expect(t.open).toHaveLength(1);
    t.send(0);
    expect(t.open).toHaveLength(2);
    t.send(0);
    expect(t.open).toHaveLength(2);
    t.send(1);
    expect(t.open[0].stopped).toBe(true);
    t.send(0); // late output from the old stream
    expect(t.count()).toBe(4);
    expect(t.kinds()).toEqual(["connecting", "live"]);
  });

  it("opens a second connection beside a silent one, and the first to speak wins", () => {
    const t = setup();
    t.live.start();
    t.send(0);
    vi.advanceTimersByTime(4100);
    expect(t.open).toHaveLength(2);
    expect(t.open[0].stopped).toBe(false);
    expect(t.statuses.at(-1)).toMatchObject({ kind: "stale", since: 1_000_000 });
    t.send(1);
    expect(t.open[0].stopped).toBe(true);
    expect(t.statuses.at(-1)).toEqual({ kind: "live" });
  });

  it("keeps trying when both connections are dead", () => {
    const t = setup();
    t.live.start();
    t.send(0);
    vi.advanceTimersByTime(4100);
    t.open[1].end(lost);
    vi.advanceTimersByTime(4100);
    expect(t.open).toHaveLength(3);
  });

  it("retries with growing waits and says why", () => {
    const t = setup();
    t.live.start();
    t.open[0].end(lost);
    expect(t.statuses.at(-1)).toEqual({ kind: "stale", since: 0, problem: lost });
    vi.advanceTimersByTime(1000);
    expect(t.open).toHaveLength(2);
    t.open[1].end(lost);
    vi.advanceTimersByTime(1000);
    expect(t.open).toHaveLength(2);
    vi.advanceTimersByTime(1000);
    expect(t.open).toHaveLength(3);
  });

  it("stops when the user has to fix something, until asked to try again", () => {
    const t = setup();
    t.live.start();
    t.open[0].end({ ...lost, retry: false });
    vi.advanceTimersByTime(120_000);
    expect(t.open).toHaveLength(1);
    expect(t.statuses.at(-1)?.kind).toBe("failed");
    t.live.restart();
    expect(t.open).toHaveLength(2);
  });

  it("waits for approval without opening more connections", () => {
    const t = setup();
    t.live.start();
    t.open[0].approval("https://login.tailscale.com/a/x");
    vi.advanceTimersByTime(300_000);
    expect(t.open).toHaveLength(1);
    t.send(0);
    expect(t.kinds()).toEqual(["connecting", "approval", "live"]);
  });

  it("gives up on a connection that never speaks", () => {
    const t = setup();
    t.live.start();
    vi.advanceTimersByTime(20_100);
    expect(t.open[0].stopped).toBe(true);
    expect(t.statuses.at(-1)).toMatchObject({ kind: "stale", problem: { kind: "silent" } });
    vi.advanceTimersByTime(1000);
    expect(t.open).toHaveLength(2);
  });

  it("opens no replacement when a reading stops it", () => {
    const open: { sample: Handlers["sample"]; stopped: boolean }[] = [];
    let seen = 0;
    const live: Live = new Live({
      open: (on) => {
        const c = { ...on, stopped: false };
        open.push(c);
        return { stop: () => void (c.stopped = true), ticks: 3 };
      },
      stallMs: 4000,
      startMs: 20_000,
      // As the background check does: stop on the second reading, the one a replacement would start on.
      onSnapshot: () => void (++seen === 2 && live.stop()),
      onStatus: () => undefined,
    });
    live.start();
    open[0].sample(emptySample(Date.now()));
    open[0].sample(emptySample(Date.now()));
    expect(open).toHaveLength(1);
    expect(open[0].stopped).toBe(true);
  });

  it("does nothing after stop", () => {
    const t = setup();
    t.live.start();
    t.send(0);
    t.live.stop();
    t.send(0);
    vi.advanceTimersByTime(60_000);
    expect(t.open).toHaveLength(1);
    expect(t.count()).toBe(1);
  });

  it("asks for approval only once the old connection stops delivering", () => {
    const t = setup(3);
    t.live.start();
    t.send(0);
    t.send(0); // opens the replacement
    t.open[1].approval("https://login.tailscale.com/a/x");
    t.send(0);
    expect(t.kinds()).toEqual(["connecting", "live"]);
    vi.advanceTimersByTime(25_000); // longer than a connection may normally take to start
    expect(t.statuses.at(-1)).toEqual({ kind: "approval", url: "https://login.tailscale.com/a/x" });
    expect(t.open[1].stopped).toBe(false);
    t.send(1);
    expect(t.kinds().at(-1)).toBe("live");
  });

  it("asks at once when the old connection ends first", () => {
    const t = setup(2);
    t.live.start();
    t.send(0);
    t.open[1].approval("https://login.tailscale.com/a/x");
    t.open[0].end(lost);
    expect(t.kinds()).toEqual(["connecting", "live", "approval"]);
    t.send(1);
    expect(t.kinds().at(-1)).toBe("live");
  });
});
