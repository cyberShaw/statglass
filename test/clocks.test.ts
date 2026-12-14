import { describe, expect, it } from "vitest";
import { aheadText, allPlaces, clockTime, findPlaces, isDay, isZone, moved, parseCities } from "../src/core/clocks";

const at = Date.UTC(2026, 11, 15, 20, 5);
const names = (s: string) => findPlaces(s).map((p) => p.name);

describe("world clock", () => {
  it("tells the time, the day and the difference", () => {
    expect(clockTime("Asia/Tokyo", "Asia/Kolkata", at, "12")).toEqual({
      time: "5:05 AM",
      weekday: "Wednesday",
      hour: 5,
      ahead: 210,
      day: undefined,
    });
    expect(clockTime("America/New_York", "Asia/Kolkata", at, "24")).toMatchObject({
      time: "15:05",
      ahead: -630,
      day: "Yesterday",
    });
    expect(clockTime("Asia/Tokyo", "Europe/London", at, "24")).toMatchObject({ time: "05:05", day: "Tomorrow" });
  });
  it("writes midnight and noon as people do", () => {
    const midnight = Date.UTC(2026, 11, 15, 0, 0);
    expect(clockTime("UTC", "UTC", midnight, "12").time).toBe("12:00 AM");
    expect(clockTime("UTC", "UTC", midnight, "24").time).toBe("00:00");
    expect(clockTime("UTC", "UTC", midnight, "24").hour).toBe(0);
  });
  it("follows daylight saving time", () => {
    const ahead = (month: number) => clockTime("Europe/London", "UTC", Date.UTC(2026, month, 15), "24").ahead;
    expect([ahead(0), ahead(6)]).toEqual([0, 60]);
  });
  it("says the difference in words", () => {
    expect([0, 60, 210, -630, 45].map(aheadText)).toEqual([
      "Same time",
      "1h ahead",
      "3h 30m ahead",
      "10h 30m behind",
      "45m ahead",
    ]);
  });
  it("finds cities that are no time zone, and ones with accents", () => {
    expect(names("san fr")[0]).toBe("San Francisco");
    expect(names("sao")).toContain("São Paulo");
    expect(names("york")[0]).toBe("New York");
    expect(names("india")).toContain("Mumbai");
    expect(names("bangalore")).toEqual(["Bengaluru"]);
    expect(names("calcutta")).toEqual(["Kolkata"]);
    expect(names("")).toContain("UTC");
    expect(names("qqqq")).toEqual([]);
  });
  it("offers only zones this system knows, each name once", () => {
    const list = allPlaces();
    expect(list.filter((p) => !isZone(p.zone))).toEqual([]);
    const keys = list.map((p) => `${p.name} ${p.zone}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it("drops saved cities it cannot use", () => {
    const json =
      '[{"name":"Rome","zone":"Europe/Rome"},{"name":"Rome","zone":"Europe/Rome"},{"name":"X","zone":"No/Zone"},3,null]';
    expect(parseCities(json)).toEqual([{ name: "Rome", zone: "Europe/Rome" }]);
    expect(parseCities("{")).toEqual([]);
    expect(parseCities(undefined)).toEqual([]);
  });
  it("moves a city, but not past the ends", () => {
    expect(moved([1, 2, 3], 2, -1)).toEqual([1, 3, 2]);
    expect(moved([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
    expect([5, 6, 17, 18].map(isDay)).toEqual([false, true, true, false]);
  });
});
