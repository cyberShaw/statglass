import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import { Scale, roundTop } from "../src/charts/scale";
import { base64Decode, utf8Decode } from "../src/core/encoding";
import { derive } from "../src/core/derive";
import { type History, record } from "../src/core/history";
import { blockedCard, helperCard } from "../src/charts/notice";
import { chartTheme } from "../src/charts/theme";
import {
  PANES,
  type View,
  needsHelper,
  newScales,
  paneCard,
  paneDetails,
  paneList,
  paneValue,
  updateScales,
} from "../src/core/panes";
import type { PingTrack } from "../src/core/pings";
import { REASON, type Sample, emptySample, ok } from "../src/core/snapshot";
import { parseBluetooth } from "../src/parsers/bluetooth";
import { parsePorts } from "../src/parsers/ports";
import { parseServices } from "../src/parsers/services";
import { parseContainers } from "../src/parsers/containers";
import { type HelperFacts, parseHelper } from "../src/parsers/helper";

const bluetooth = ok(parseBluetooth(readFileSync(`${__dirname}/fixtures/bluetooth-handmade.json`, "utf8"), "", "")!);

/** A minute of answers, with two lost. */
function pings(end: number): PingTrack[] {
  const track = (id: string, name: string, ms: number): PingTrack => ({
    id,
    name,
    host: "192.0.2.1",
    points: Array.from({ length: 60 }, (_, i) => ({
      at: end - (59 - i) * 1000,
      value: i === 20 || i === 41 ? undefined : ms + (i % 7),
    })),
  });
  return [track("internet", "Internet", 13), track("router", "Router", 2), track("ssh:box", "box", 6)];
}

function realView(): View {
  let facts: HelperFacts | undefined;
  let previous: Sample | undefined;
  let history: History = {};
  let snapshot = derive(undefined, emptySample(0), 0);
  for (const line of readFileSync(`${__dirname}/fixtures/helper-m5.txt`, "utf8").split("\n")) {
    const r = parseHelper(line, facts);
    if (!r) continue;
    facts = r.facts;
    snapshot = derive(previous, r.sample, r.sample.at);
    history = record(history, snapshot);
    previous = r.sample;
  }
  const scales = newScales();
  updateScales(scales, history, 0);
  return {
    snapshot,
    history,
    scales,
    appearance: "dark",
    unit: "c",
    lagMs: 1200,
    bluetooth,
    ports: parsePorts(readFileSync(`${__dirname}/fixtures/extras-ports-mac.txt`, "utf8")),
    services: parseServices(readFileSync(`${__dirname}/fixtures/extras-services-mac.txt`, "utf8")),
    websites: {
      list: ["https://example.com/", "https://down.example/"],
      checks: {
        "https://example.com/": {
          url: "https://example.com/",
          at: snapshot.receivedAt,
          code: 200,
          ms: 90,
          certExpires: snapshot.receivedAt + 40 * 86_400_000,
        },
        "https://down.example/": { url: "https://down.example/", at: snapshot.receivedAt, error: "Name not found" },
      },
    },
    containers: parseContainers(readFileSync(`${__dirname}/fixtures/extras-containers-docker.txt`, "utf8")),
    pings: pings(snapshot.receivedAt),
  };
}
const decode = (markdown: string) => utf8Decode(base64Decode(/base64,([^?)]+)/.exec(markdown)![1]));

describe("cards", () => {
  const view = realView();
  const now = view.snapshot.receivedAt;

  for (const pane of PANES.filter((p) => p !== "system"))
    it(`${pane} draws the same whole or in encoded parts`, () => {
      const card = paneCard(pane, view);
      if (!card.ok) throw new Error(card.reason);
      const squash = (s: string) => s.replace(/\s+/g, "");
      const whole = card.value.svg(now + 2000);
      expect(whole).not.toMatch(/NaN|undefined|Infinity/);
      expect(squash(decode(card.value.image(now + 2000)))).toBe(squash(whole));
    });

  it("only shifts the line between readings", () => {
    const card = paneCard("cpu", view);
    if (!card.ok) throw new Error(card.reason);
    const paths = (s: string) => s.match(/data-series="0" d="[^"]+"/)![0];
    const first = decode(card.value.image(now + 1000));
    const later = decode(card.value.image(now + 1500));
    expect(paths(later)).toBe(paths(first));
    const at = (s: string) => Number(/translate\((-?[\d.]+) 0\)/.exec(s)![1]);
    // The plot is about 370 px wide for 60 s.
    expect(at(first) - at(later)).toBeGreaterThan(2.5);
    expect(at(first) - at(later)).toBeLessThan(3.5);
  });

  it("charts the whole machine when the CPU's share of the power is unknown", () => {
    const power = view.snapshot.power;
    if (!power.ok) throw new Error(power.reason);
    const snapshot = { ...view.snapshot, power: { ok: true as const, value: { systemWatts: 11, gpuWatts: 0.03 } } };
    const history = { ...view.history, cpuWatts: undefined, systemWatts: [{ at: now - 1000, value: 11 }] };
    const partial: View = { ...view, snapshot, history, scales: newScales() };
    updateScales(partial.scales, history, now);
    const card = paneCard("power", partial);
    if (!card.ok) throw new Error(card.reason);
    expect(card.value.svg(now)).toContain("Whole machine");
    expect(card.value.svg(now)).not.toContain("GPU 0.0 W");
    expect(paneDetails("power", partial)).toContainEqual(expect.objectContaining({ text: "0.0 W" }));
  });

  it("leaves room for the list in the launcher's pane", () => {
    // Raycast shows about 350 px of a pane. The heading and two rows of the list need 88 of them.
    for (const pane of PANES.filter((p) => p !== "system")) {
      const card = paneCard(pane, view);
      if (!card.ok) throw new Error(card.reason);
      expect(Number(/height="(\d+)"/.exec(card.value.svg(now))![1]), pane).toBeLessThanOrEqual(292);
      expect(paneList(pane, view), pane).toBeDefined();
    }
  });

  it("draws the list with the same facts in words", () => {
    const list = paneList("cpu", view)!;
    expect(list.svg(0)).not.toMatch(/NaN|undefined/);
    expect(list.alt).toMatch(/^Using the most CPU: /);
  });

  it("never leaves a heading without rows", () => {
    const empty: View = { ...view, snapshot: derive(undefined, emptySample(0), 0), history: {} };
    for (const v of [view, empty])
      for (const pane of PANES) {
        const list = paneDetails(pane, v);
        list.forEach((d, i) => {
          if ("heading" in d) expect(list[i + 1], `${pane}: ${d.heading}`).toHaveProperty("title");
        });
      }
    expect(paneList("cpu", empty)).toBeUndefined();
  });

  it("offers the helper only where it would fill the pane", () => {
    const lacking = derive(undefined, emptySample(0, REASON.needsHelper), 0);
    expect(PANES.filter((p) => needsHelper(p, lacking))).toEqual(["gpu", "power", "sensors"]);
    expect(PANES.filter((p) => needsHelper(p, view.snapshot))).toEqual([]);
    for (const update of [false, true]) {
      const card = helperCard(chartTheme("dark"), { machine: "build-mac", update });
      expect(card.alt).toContain("build-mac");
      // Nothing in the offer may be cut short.
      expect(card.svg(0).replace(/(Install|Update) Helper…/g, "")).not.toContain("…");
    }
  });

  it("copes with a machine that reports nothing", () => {
    const empty: View = { ...view, snapshot: derive(undefined, emptySample(0), 0), history: {} };
    for (const pane of PANES) {
      const card = paneCard(pane, empty);
      if (card.ok) expect(card.value.svg(0)).not.toMatch(/NaN|undefined/);
      else expect(typeof card.reason).toBe("string");
      expect(paneValue(pane, empty).value).toBeTruthy();
      expect(Array.isArray(paneDetails(pane, empty))).toBe(true);
    }
  });
});

describe("chart scale", () => {
  it("uses round tops", () => {
    expect([3, 12, 51, 100, 0].map((v) => roundTop(v, 1))).toEqual([5, 20, 100, 100, 1]);
  });
  it("glides up and holds on before shrinking", () => {
    const s = new Scale(100);
    s.update(900, 1000);
    expect(s.top).toBe(1000);
    expect(s.at(1000)).toBe(100);
    expect(s.settled(1200)).toBe(false);
    expect(s.at(1500)).toBe(1000);
    s.update(450, 2000);
    expect(s.top).toBe(1000);
    s.update(90, 3000);
    expect(s.top).toBe(100);
  });
});

describe("cost per chart frame", () => {
  const view = realView();
  const now = view.snapshot.receivedAt + 2000;
  /** A full minute of readings, when lines are longest. */
  const history = Object.fromEntries(
    Object.entries(view.history).map(([key, points]) => [
      key,
      Array.from({ length: 62 }, (_, i) => ({ at: now - (61 - i) * 1000, value: points![i % points!.length].value })),
    ]),
  ) as History;

  it("keeps the text Tinycast scans for every frame short", () => {
    for (const pane of PANES) {
      const card = paneCard(pane, { ...view, history });
      const list = paneList(pane, { ...view, history })?.image(0, "unnamed") ?? "";
      expect((card.ok ? card.value.image(now, "unnamed") : "").length + list.length, pane).toBeLessThan(40_000);
    }
  });
  it("starts with something that differs, and holds plain characters only", () => {
    const card = paneCard("sensors", view);
    if (!card.ok) throw new Error(card.reason);
    const [a, b] = [card.value.image(now, "unnamed"), card.value.image(now + 33, "unnamed")];
    expect(a.slice(0, 8)).not.toBe(b.slice(0, 8));
    expect(a).toMatch(/^!\[\d+\]\([\x21-\x7e]+\)$/);
  });
  it("lets the line glide by itself at the same speed", () => {
    const card = paneCard("cpu", view);
    if (!card.ok) throw new Error(card.reason);
    const svg = decode(card.value.image(now, "glides"));
    const [, from, to] = /from="(-?[\d.]+) 0" to="(-?[\d.]+) 0" dur="60000ms"/.exec(svg)!.map(Number);
    const x = (at: number) => Number(/translate\((-?[\d.]+) 0\)/.exec(decode(card.value.image(at)))![1]);
    expect((from - to) / 60).toBeCloseTo(x(now) - x(now + 1000), 1);
    expect(card.value.image(now, "glides")).toContain("![CPU");
  });
});

describe("drawing for Tinycast", () => {
  // Its renderer draws an rgba() gradient stop solid and skips filters, which once turned every dark card white.
  it("uses nothing its renderer gets wrong", () => {
    for (const appearance of ["light", "dark"] as const) {
      const view = { ...realView(), appearance };
      const t = chartTheme(appearance);
      const cards = [
        ...PANES.flatMap((pane) => {
          const c = paneCard(pane, view);
          return [c.ok ? c.value : undefined, paneList(pane, view)];
        }),
        helperCard(t, { machine: "build-mac", update: false }),
        blockedCard(t, { kind: "problem", title: "Machine name not found", advice: "Check the name." }),
      ];
      for (const card of cards.filter((c) => !!c)) {
        const svg = card.svg(view.snapshot.receivedAt);
        expect(svg).not.toMatch(/stop-color="rgba|<filter|filter=/);
        // Only the first name counts there.
        expect(svg).toMatch(/^<svg [^>]*font-family="'\.AppleSystemUIFont'/);
      }
    }
  });
});

describe("rows in each list", () => {
  it("follows the setting", () => {
    const named = (rows?: number) =>
      paneDetails("memory", { ...realView(), rows }).filter((d) => !("heading" in d)).length;
    expect(named()).toBe(5);
    expect(named(3)).toBe(3);
    expect(named(8)).toBe(8);
  });
});

describe("the Network list's Traffic group", () => {
  const headings = (v: View) => paneDetails("network", v).flatMap((d) => ("heading" in d ? [d.heading] : []));
  it("comes before This network and Connections, so it shows without scrolling", () => {
    const t = { rx: 2e9, tx: 1e9 };
    const v = { ...realView(), traffic: { today: t, month: t, lastMonth: { rx: 0, tx: 0 }, since: "2026-12-16" } };
    const list = headings(v);
    expect(list.indexOf("Traffic")).toBeLessThan(list.indexOf("Connections"));
    expect(paneDetails("network", v)).toContainEqual(expect.objectContaining({ title: "Today" }));
  });
  it("says why it is empty before the background check has counted anything", () => {
    expect(paneDetails("network", realView())).toContainEqual(
      expect.objectContaining({ title: "Not counted yet", text: "Background check counts it" }),
    );
  });
});
