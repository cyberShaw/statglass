import { describe, expect, it } from "vitest";
import { WEBSITE_MISSES, watchWebsites } from "../src/alerts/website-watch";
import { parseCurl, websiteLevel, websiteName, websiteText, websiteUrl } from "../src/core/websites";

const now = Date.UTC(2026, 11, 16);
const DAY = 86_400_000;
const curl = (code: string, seconds: string, verify: string, expires?: string) =>
  `curl@@ ${code} ${seconds} ${verify}\nSubject:CN = example.com\n${expires ? `Expire date:${expires}\n` : ""}`;

describe("website addresses", () => {
  it("adds https, and refuses what is not a web address", () => {
    expect(websiteUrl("example.com")).toBe("https://example.com/");
    expect(websiteUrl("http://example.com/health")).toBe("http://example.com/health");
    expect(websiteUrl("ftp://example.com")).toBeUndefined();
    expect(websiteUrl("-o /tmp/x")).toBeUndefined();
    expect(websiteUrl("intranet")).toBeUndefined();
    expect(websiteUrl("localhost:8765")).toBe("http://localhost:8765/");
    expect(websiteUrl("10.20.30.20/health")).toBe("http://10.20.30.20/health");
    expect(websiteUrl("nas.local")).toBe("http://nas.local/");
    expect(websiteUrl("https://localhost:8443")).toBe("https://localhost:8443/");
    expect(websiteUrl("172.32.0.1")).toBe("https://172.32.0.1/");
    expect(websiteName("https://example.com/health")).toBe("example.com/health");
  });
});

describe("a website check", () => {
  it("reads the status, time and the site's own certificate", () => {
    const c = parseCurl("https://example.com/", curl("200", "0.141", "0", "Feb 22 23:53:08 2027 GMT"), 0, now);
    expect(c).toMatchObject({ code: 200, ms: 141 });
    expect(websiteText(c, now)).toBe("200, 141 ms, certificate 68 days");
    expect(websiteLevel(c, now)).toBe("normal");
  });
  it("names why nothing answered", () => {
    const c = parseCurl("https://nope.invalid/", curl("000", "0.01", "0"), 6, now);
    expect([c.error, websiteLevel(c, now)]).toEqual(["Name not found", "critical"]);
    expect(parseCurl("https://x.example/", curl("000", "0", "1"), 60, now)).toMatchObject({ certProblem: true });
    expect(parseCurl("https://x.example/", "", 60, now).error).toBe("Certificate not trusted");
    expect(parseCurl("https://x.example/", "", 51, now).error).toBe("Certificate name mismatch");
  });
  it("warns before a certificate expires, and on server errors", () => {
    const soon = parseCurl(
      "https://a.example/",
      curl("200", "0.1", "0", new Date(now + 5 * DAY).toUTCString()),
      0,
      now,
    );
    expect(websiteLevel(soon, now)).toBe("high");
    expect(websiteLevel(parseCurl("https://a.example/", curl("503", "0.1", "0"), 0, now), now)).toBe("critical");
  });
});

describe("website alerts", () => {
  const down = { url: "https://a.example/", at: now, error: "No answer in 10 s" };
  const up = { url: "https://a.example/", at: now, code: 200 };
  it("tells once after three misses in a row, and when it is back", () => {
    let state = {};
    const told: string[] = [];
    for (let i = 0; i < WEBSITE_MISSES + 2; i++) {
      const r = watchWebsites(state, [down], now);
      state = r.state;
      told.push(...r.alerts.map((a) => a.title));
    }
    told.push(...watchWebsites(state, [up], now).alerts.map((a) => a.title));
    expect(told).toEqual(["a.example is down", "a.example is back"]);
  });
  it("tells about an expiring certificate at 14, 7, 3 and 1 days, once each", () => {
    let state = {};
    const told: string[] = [];
    for (const days of [20, 14, 13, 7, 6, 3, 1, 1]) {
      const r = watchWebsites(state, [{ ...up, certExpires: now + days * DAY + 1000 }], now);
      state = r.state;
      told.push(...r.alerts.map((a) => a.title));
    }
    expect(told).toEqual([
      "a.example's certificate expires in 14 days",
      "a.example's certificate expires in 7 days",
      "a.example's certificate expires in 3 days",
      "a.example's certificate expires tomorrow",
    ]);
  });
});
