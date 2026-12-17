// [TEST · unit (Vitest)]
// What: Tests the operating calendar: each calendar rule, holidays, custom days, day-specific
//       minimum staff.
// Why:  Proves B1–B5 work before any roster is built on top of them.

import { describe, expect, it } from "vitest";
import { buildCoverageRequirements } from "../calendar";
import { weekdayOf } from "../dates";
import type { BrandProcess } from "../types";
import { brandProcess, schedulerInput } from "./fixtures";

// Helper: run the calendar for one brand-process in January 2027 and list the dates that need
// cover.
/** Dates in January 2027 on which this brand-process needs cover. */
function requiredDays(
  bp: BrandProcess,
  extra: Parameters<typeof schedulerInput>[0] = {},
): string[] {
  const req = buildCoverageRequirements(schedulerInput({ brandProcesses: [bp], ...extra }));
  return [...req].filter(([, needed]) => needed.has(bp.id)).map(([date]) => date);
}

// How to read a test: describe() groups related tests, it() is one test named after the rule it
// proves, and expect(actual).toEqual(expected) fails the test if the two differ. January 2027 has
// 31 days, 5 Sundays and 3 public holidays (see fixtures.ts), which is where the expected counts
// come from.
describe("operating calendar", () => {
  it("B1 ALL_DAYS: needs cover every day, including Sundays and public holidays", () => {
    const days = requiredDays(brandProcess({ calendarRule: "ALL_DAYS" }));
    expect(days).toHaveLength(31);
    expect(days).toContain("2027-01-03"); // Sunday
    expect(days).toContain("2027-01-26"); // Republic Day
  });

  it("B2 HOLIDAYS_OFF: every day except the 3 public holidays", () => {
    const days = requiredDays(brandProcess({ calendarRule: "HOLIDAYS_OFF" }));
    expect(days).toHaveLength(28);
    expect(days).not.toContain("2027-01-01");
    expect(days).not.toContain("2027-01-14");
    expect(days).not.toContain("2027-01-26");
    expect(days).toContain("2027-01-03"); // Sundays still run
  });

  it("B3 SUNDAYS_AND_HOLIDAYS_OFF: no Sundays (5) and no holidays (3)", () => {
    const days = requiredDays(brandProcess({ calendarRule: "SUNDAYS_AND_HOLIDAYS_OFF" }));
    expect(days).toHaveLength(31 - 5 - 3);
    expect(days.some((d) => weekdayOf(d) === "SUN")).toBe(false);
    expect(days).not.toContain("2027-01-14");
  });

  it("CUSTOM: only the chosen weekdays, with holidays off unless configured otherwise", () => {
    const monWedFri = brandProcess({ calendarRule: "CUSTOM", customDays: ["MON", "WED", "FRI"] });
    // 4 Mondays + 4 Wednesdays + 5 Fridays = 13, minus Fri 1 Jan (New Year's Day).
    expect(requiredDays(monWedFri)).toHaveLength(12);
    expect(requiredDays({ ...monWedFri, customHolidaysOff: false })).toHaveLength(13);
  });

  it("B4: processes of the same brand follow their own calendars and staffing", () => {
    const cs = brandProcess({ id: "cs", calendarRule: "ALL_DAYS", minStaff: 2 });
    const acc = brandProcess({
      id: "acc",
      processCode: "ACC",
      calendarRule: "SUNDAYS_AND_HOLIDAYS_OFF",
    });
    const sunday = buildCoverageRequirements(schedulerInput({ brandProcesses: [cs, acc] })).get(
      "2027-01-03",
    )!;
    expect(sunday.get("cs")).toBe(2);
    expect(sunday.has("acc")).toBe(false);
  });

  it("B5: a weekday rule raises minimum staff on that weekday only", () => {
    const bp = brandProcess({ calendarRule: "SUNDAYS_AND_HOLIDAYS_OFF", dayRules: { SAT: 2 } });
    const req = buildCoverageRequirements(schedulerInput({ brandProcesses: [bp] }));
    expect(req.get("2027-01-02")!.get(bp.id)).toBe(2); // Saturday
    expect(req.get("2027-01-04")!.get(bp.id)).toBe(1); // Monday
  });

  it("B5: a date override beats the weekday rule, and can open or close a day", () => {
    const bp = brandProcess({ calendarRule: "HOLIDAYS_OFF", dayRules: { MON: 2 } });
    const req = buildCoverageRequirements(
      schedulerInput({
        brandProcesses: [bp],
        coverageOverrides: [
          { brandProcessId: bp.id, date: "2027-01-25", minStaff: 3 }, // Monday sale: 3, not 2
          { brandProcessId: bp.id, date: "2027-01-26", minStaff: 1 }, // open on Republic Day
          { brandProcessId: bp.id, date: "2027-01-27", minStaff: 0 }, // closed this Wednesday
        ],
      }),
    );
    expect(req.get("2027-01-25")!.get(bp.id)).toBe(3);
    expect(req.get("2027-01-26")!.get(bp.id)).toBe(1);
    expect(req.get("2027-01-27")!.has(bp.id)).toBe(false);
  });

  it("ignores inactive brand-processes", () => {
    expect(requiredDays(brandProcess({ active: false }))).toEqual([]);
  });

  it("is deterministic regardless of input order", () => {
    const a = brandProcess({ id: "a" });
    const b = brandProcess({ id: "b", calendarRule: "HOLIDAYS_OFF" });
    const one = buildCoverageRequirements(schedulerInput({ brandProcesses: [a, b] }));
    const two = buildCoverageRequirements(schedulerInput({ brandProcesses: [b, a] }));
    expect([...one.get("2027-01-04")!.keys()]).toEqual([...two.get("2027-01-04")!.keys()]);
    expect(one).toEqual(two);
  });
});
