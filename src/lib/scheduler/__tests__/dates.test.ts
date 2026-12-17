// [TEST · unit (Vitest)]
// What: Tests date helpers: days in a month, weekdays, week boundaries.
// Why:  Off-by-one date bugs would break every rule built on top.

import { describe, expect, it } from "vitest";
import { addDays, eachDay, monthDays, weekdayOf } from "../dates";

// How to read a test: describe() groups related tests, it() is one test named after the rule it
// proves, and expect(actual).toEqual(expected) fails the test if the two differ.
describe("dates", () => {
  it("knows the weekday of a date", () => {
    expect(weekdayOf("2027-01-01")).toBe("FRI");
    expect(weekdayOf("2027-01-03")).toBe("SUN");
    expect(weekdayOf("2027-01-04")).toBe("MON");
  });

  it("lists every day of a month, including leap years", () => {
    expect(monthDays("2027-01")).toHaveLength(31);
    expect(monthDays("2027-02")).toHaveLength(28);
    expect(monthDays("2028-02").at(-1)).toBe("2028-02-29");
  });

  it("adds days across month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });

  it("lists an inclusive date range, and nothing when the range is backwards", () => {
    expect(eachDay("2027-01-30", "2027-02-02")).toEqual([
      "2027-01-30",
      "2027-01-31",
      "2027-02-01",
      "2027-02-02",
    ]);
    expect(eachDay("2027-01-05", "2027-01-04")).toEqual([]);
  });
});
