// [TEST · unit (Vitest)]
// What: Tests suggestDayOff: the "give them a day off" fix for a person who works too many days in
//       a row or misses a weekly off.
// Why:  The Overview offers these options as one-click fixes, so each one must really clear the
//       error and must never create a new one. The demo month's Nikhil Verma error is the real case.

import { describe, expect, it } from "vitest";
import { monthDays } from "../dates";
import { generateRoster } from "../generate";
import { conflictKey } from "../summary";
import { suggestDayOff, type DayOffOption } from "../suggestDayOff";
import type { Conflict, RosterEntry, SchedulerInput } from "../types";
import { validateRoster } from "../validate";
import { brandProcess, employee, JAN_2027, primary, schedulerInput } from "./fixtures";
import { seedSchedulerInput } from "./seedInput";

/** The roster after applying an option: the person off that day, each cover added to their cell. */
function apply(entries: RosterEntry[], personId: string, option: DayOffOption): RosterEntry[] {
  return entries.map((e) => {
    if (e.date !== option.date) return e;
    if (e.employeeId === personId) return { ...e, status: "WEEKLY_OFF", brandProcessIds: [] };
    const added = option.covers.filter((c) => c.employeeId === e.employeeId);
    if (added.length === 0) return e;
    const ids = [...e.brandProcessIds, ...added.map((c) => c.brandProcessId)];
    return { ...e, status: "WORK", brandProcessIds: [...new Set(ids)].sort() };
  });
}

const errorKeys = (input: SchedulerInput, entries: RosterEntry[]): string[] =>
  validateRoster(input, entries)
    .conflicts.filter((c) => c.severity === "error")
    .map(conflictKey);

describe("suggestDayOff on the demo month", () => {
  const input = seedSchedulerInput();
  const roster = generateRoster(input);
  const nikhil = roster.conflicts.find((c) => c.type === "TOO_MANY_CONSECUTIVE_DAYS")!;

  it("offers days inside Nikhil Verma's stretch, each with someone covering that work", () => {
    const options = suggestDayOff(input, roster.entries, nikhil);
    expect(options.length).toBeGreaterThan(0);
    for (const option of options) {
      // Sat 2 – Sat 9 Jan is the stretch.
      expect(option.date >= "2027-01-02" && option.date <= "2027-01-09").toBe(true);
      expect(option.covers.length).toBeGreaterThan(0);
      expect(option.covers.every((c) => c.employeeId !== nikhil.employeeId)).toBe(true);
    }
  });

  it("every option clears the error and adds no new error (checked by the validator)", () => {
    const before = new Set(errorKeys(input, roster.entries));
    for (const option of suggestDayOff(input, roster.entries, nikhil)) {
      const after = errorKeys(input, apply(roster.entries, nikhil.employeeId!, option));
      expect(after).not.toContain(conflictKey(nikhil));
      expect(after.every((key) => before.has(key))).toBe(true);
      expect(after.length).toBe(before.size - 1);
    }
  });

  it("is deterministic", () => {
    expect(suggestDayOff(input, roster.entries, nikhil)).toEqual(
      suggestDayOff(input, roster.entries, nikhil),
    );
  });

  it("returns nothing for a conflict it does not fix (a coverage gap)", () => {
    const gap = roster.conflicts.find((c) => c.type === "OFF_OR_LEAVE_ON_REQUIRED_DAY")!;
    expect(suggestDayOff(input, roster.entries, gap)).toEqual([]);
  });
});

describe("suggestDayOff on small rosters", () => {
  // One brand-process open every day, a worker and a spare colleague who can cover it.
  const twoPeople = (spare: boolean): SchedulerInput =>
    schedulerInput({
      employees: [
        employee({ id: "a", name: "Asha Rao" }),
        employee({
          id: "b",
          name: "Bilal Khan",
          role: spare ? "floater" : "agent",
          podId: "pod-9",
        }),
      ],
      brandProcesses: [brandProcess({ id: "bp-1" })],
      assignments: [primary("a", "bp-1")],
    });
  // Asha works the 1st–10th (10 days in a row), then is off; Bilal is on duty every day, idle.
  const entries: RosterEntry[] = monthDays(JAN_2027).flatMap((date) => [
    {
      employeeId: "a",
      date,
      status: date <= "2027-01-10" ? "WORK" : "WEEKLY_OFF",
      brandProcessIds: date <= "2027-01-10" ? ["bp-1"] : [],
      isManualOverride: false,
    },
    { employeeId: "b", date, status: "WORK", brandProcessIds: [], isManualOverride: false },
  ]);
  const stretch = (input: SchedulerInput): Conflict =>
    validateRoster(input, entries).conflicts.find(
      (c) => c.type === "TOO_MANY_CONSECUTIVE_DAYS" && c.employeeId === "a",
    )!;

  it("finds a day that splits the stretch, with the spare person covering", () => {
    const input = twoPeople(true);
    const options = suggestDayOff(input, entries, stretch(input));
    expect(options.length).toBeGreaterThan(0);
    expect(options[0].covers).toEqual([{ employeeId: "b", brandProcessId: "bp-1" }]);
    // Splitting 10 days at day d leaves d-1 and 10-d days: both must be 6 or fewer.
    for (const o of options) expect(o.date >= "2027-01-04" && o.date <= "2027-01-07").toBe(true);
  });

  it("offers nothing when nobody could cover the work that day", () => {
    // Bilal is an agent in another pod with no link to the brand: never suggested as cover.
    const input = twoPeople(false);
    expect(suggestDayOff(input, entries, stretch(input))).toEqual([]);
  });
});
