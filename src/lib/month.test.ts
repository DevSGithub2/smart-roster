// [TEST · unit (Vitest)]
// What: Tests month parsing, moving between months (incl. December -> January) and formatting.
// Why:  The month comes from the URL, so bad input must be handled.

import { describe, expect, it } from "vitest";
import { DEFAULT_MONTH } from "@/lib/config";
import { formatMonth, isMonthKey, parseMonth, shiftMonth } from "@/lib/month";

// How to read a test: describe() groups related tests, it() is one test named after the rule it
// proves, and expect(actual).toEqual(expected) fails the test if the two differ.
describe("month helpers", () => {
  it("accepts only YYYY-MM with a real month", () => {
    expect(isMonthKey("2027-01")).toBe(true);
    expect(isMonthKey("2027-13")).toBe(false);
    expect(isMonthKey("2027-1")).toBe(false);
    expect(isMonthKey(undefined)).toBe(false);
  });

  it("falls back to the demo month for bad input", () => {
    expect(parseMonth("garbage")).toBe(DEFAULT_MONTH);
    expect(parseMonth(undefined)).toBe(DEFAULT_MONTH);
    expect(parseMonth(["2027-03", "2027-04"])).toBe("2027-03");
  });

  it("rolls over year boundaries in both directions", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
    expect(shiftMonth("2027-01", 14)).toBe("2028-03");
  });

  it("formats a month for display", () => {
    expect(formatMonth("2027-01")).toBe("January 2027");
  });
});

describe("formatMonth short style", () => {
  it("abbreviates the month for narrow screens", () => {
    expect(formatMonth("2027-01", "short")).toBe("Jan 2027");
    expect(formatMonth("2027-09", "short").length).toBeLessThan(formatMonth("2027-09").length);
  });
});
