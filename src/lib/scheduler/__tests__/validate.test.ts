// [TEST · unit (Vitest)]
// What: Tests conflict detection: every conflict type (D1–D7), suggestions, late leave, and the
//       real demo month.
// Why:  Validation is used after every edit, so it must be right on its own.

import { describe, expect, it } from "vitest";
import { earnedCompOffs } from "../compOffs";
import { weekdayOf } from "../dates";
import { generateRoster } from "../generate";
import { conflictKey } from "../summary";
import { suggestDayOff } from "../suggestDayOff";
import type { Assignment, Conflict, Leave, RosterEntry, SchedulerInput } from "../types";
import { reconcileRoster, validateRoster } from "../validate";
import { brandProcess, employee, JAN_HOLIDAYS, schedulerInput } from "./fixtures";
import { seedSchedulerInput } from "./seedInput";

// Helpers to build assignments, leaves and roster entries by hand. These tests feed the validator
// hand-written rosters, the way a manager's edits would look.
const primary = (employeeId: string, brandProcessId: string): Assignment => ({
  employeeId,
  brandProcessId,
  kind: "primary",
});
const backup = (employeeId: string, brandProcessId: string): Assignment => ({
  employeeId,
  brandProcessId,
  kind: "backup",
});
const leaveOn = (employeeId: string, date: string): Leave => ({
  employeeId,
  startDate: date,
  endDate: date,
  type: "planned",
  status: "approved",
});
const work = (employeeId: string, date: string, brandProcessIds: string[]): RosterEntry => ({
  employeeId,
  date,
  status: "WORK",
  brandProcessIds,
  isManualOverride: true,
});
const errors = (conflicts: Conflict[]): Conflict[] =>
  conflicts.filter((c) => c.severity === "error");
const ofType = (conflicts: Conflict[], type: Conflict["type"]): Conflict[] =>
  conflicts.filter((c) => c.type === type);

/** Lumen: Priya alone on a 365-day brand-process, Arjun (floater, same pod) optionally Priya's backup. */
function lumen(withBackup: boolean, extra: Partial<SchedulerInput> = {}): SchedulerInput {
  return schedulerInput({
    employees: [
      employee({ id: "priya", name: "Priya Sharma", preferredOffDays: ["SUN"] }),
      employee({ id: "arjun", name: "Arjun Mehta", role: "floater" }),
    ],
    brandProcesses: [brandProcess({ id: "lumen-cs", brandName: "Lumen Skincare" })],
    assignments: [
      primary("priya", "lumen-cs"),
      ...(withBackup ? [backup("arjun", "lumen-cs")] : []),
    ],
    ...extra,
  });
}

// How to read a test: describe() groups related tests, it() is one test named after the rule it
// proves, and expect(actual).toEqual(expected) fails the test if the two differ. Each test writes
// (or changes) a roster and checks exactly which conflicts come out.
describe("validateRoster", () => {
  it("finds no errors in a roster that meets every rule", () => {
    const roster = generateRoster(lumen(true));
    expect(errors(roster.conflicts)).toEqual([]);
  });

  it("D3: blames the absence when a weekly off leaves a sole-resource brand uncovered", () => {
    const roster = generateRoster(lumen(false));
    const gaps = ofType(roster.conflicts, "OFF_OR_LEAVE_ON_REQUIRED_DAY");
    expect(gaps.length).toBeGreaterThan(0);
    expect(gaps.every((c) => c.severity === "error" && c.employeeId === "priya")).toBe(true);
    expect(gaps[0].message).toContain("Priya Sharma is on weekly off");
    // Not a listed backup, but the same pod's floater is suggested (F1: help find a resolution).
    expect(gaps[0].candidates[0]).toMatchObject({
      employeeId: "arjun",
      reason: "Floater in the same pod",
    });
  });

  it("D1: flags a required brand-process that nobody is assigned to", () => {
    const input = schedulerInput({
      employees: [employee({ id: "x" })],
      brandProcesses: [brandProcess({ id: "orphan", calendarRule: "SUNDAYS_AND_HOLIDAYS_OFF" })],
    });
    const { conflicts } = generateRoster(input);
    const gaps = ofType(conflicts, "NO_COVERAGE");
    expect(gaps).toHaveLength(23);
    expect(gaps[0].message).toContain("Nobody is assigned to it as primary");
  });

  it("D4: flags too few people when the minimum is higher than the team", () => {
    const input = schedulerInput({
      employees: [employee({ id: "varun", name: "Varun Kapoor" })],
      brandProcesses: [
        brandProcess({
          id: "orbit",
          calendarRule: "SUNDAYS_AND_HOLIDAYS_OFF",
          dayRules: { SAT: 2 },
        }),
      ],
      assignments: [primary("varun", "orbit")],
    });
    const short = ofType(generateRoster(input).conflicts, "UNDER_MIN_STAFF");
    expect(short.map((c) => c.date)).toEqual([
      "2027-01-02",
      "2027-01-09",
      "2027-01-16",
      "2027-01-23",
      "2027-01-30",
    ]);
    expect(short[0].message).toContain(
      "needs 2 people on Sat 2 Jan, but only Varun Kapoor is covering",
    );
  });

  it("D2: flags a manual edit that goes over daily capacity", () => {
    const input = lumen(true, {
      employees: [employee({ id: "priya", maxBrandProcessesPerDay: 1 })],
      brandProcesses: [brandProcess({ id: "a" }), brandProcess({ id: "b", processCode: "ACC" })],
      assignments: [primary("priya", "a"), primary("priya", "b")],
    });
    const { conflicts } = validateRoster(input, [work("priya", "2027-01-05", ["a", "b"])]);
    expect(ofType(conflicts, "OVER_CAPACITY")).toHaveLength(1);
  });

  it("D2: flags two different shifts on one day", () => {
    const input = schedulerInput({
      employees: [employee({ id: "x" })],
      brandProcesses: [brandProcess({ id: "day" }), brandProcess({ id: "night", shift: "NIGHT" })],
      assignments: [primary("x", "day"), primary("x", "night")],
    });
    const { conflicts } = validateRoster(input, [work("x", "2027-01-05", ["day", "night"])]);
    expect(ofType(conflicts, "SHIFT_CLASH")[0].message).toContain("DAY and NIGHT shifts");
  });

  it("D5: one absence that leaves two brands uncovered is an error; one covered brand makes it a warning", () => {
    const twoBrands = (withBackup: boolean): SchedulerInput =>
      schedulerInput({
        employees: [
          employee({ id: "sneha", name: "Sneha Iyer" }),
          employee({ id: "arjun", role: "floater" }),
        ],
        brandProcesses: [
          brandProcess({
            id: "petal",
            brandId: "petal",
            brandName: "Petal & Pine",
            calendarRule: "SUNDAYS_AND_HOLIDAYS_OFF",
          }),
          brandProcess({
            id: "quill",
            brandId: "quill",
            brandName: "Quill Stationery",
            calendarRule: "SUNDAYS_AND_HOLIDAYS_OFF",
          }),
        ],
        assignments: [
          primary("sneha", "petal"),
          primary("sneha", "quill"),
          ...(withBackup ? [backup("arjun", "petal")] : []),
        ],
        leaves: [leaveOn("sneha", "2027-01-22")],
      });
    const bothOpen = ofType(generateRoster(twoBrands(false)).conflicts, "MULTI_BRAND_GAP");
    expect(bothOpen).toHaveLength(1);
    expect(bothOpen[0].severity).toBe("error");
    expect(bothOpen[0].message).toContain("affects 2 brands");

    const oneOpen = ofType(generateRoster(twoBrands(true)).conflicts, "MULTI_BRAND_GAP");
    expect(oneOpen[0].severity).toBe("warning");
    expect(oneOpen[0].message).toContain("Quill Stationery (no cover)");
  });

  it("D6: flags a week where a manual edit removed someone's weekly off", () => {
    const input = lumen(true);
    const roster = generateRoster(input);
    // Priya's first planned off. Where it falls depends on the days-in-a-row limit (she cannot wait
    // for Sunday the 10th), so the test reads it from the roster instead of hard-coding a date.
    const firstOff = roster.entries.find(
      (e) => e.employeeId === "priya" && e.status === "WEEKLY_OFF",
    );
    expect(firstOff).toBeDefined();
    const offDate = firstOff?.date ?? "";
    const edited = roster.entries.map((e) =>
      e.employeeId === "priya" && e.date === offDate ? work("priya", e.date, ["lumen-cs"]) : e,
    );
    const missing = ofType(validateRoster(input, edited).conflicts, "WEEKLY_OFF_MISSING");
    expect(missing).toHaveLength(1);
    // The conflict is dated at the first day of the week that lost its off (a Monday).
    expect(missing[0]).toMatchObject({ severity: "error", employeeId: "priya" });
    expect(weekdayOf(missing[0].date)).toBe("MON");
    expect(weekdayOf(offDate)).not.toBe("SUN");
  });

  it("D7: an overridden preference is only a warning, and says why", () => {
    const input = schedulerInput({
      employees: [
        employee({ id: "varun" }),
        employee({ id: "nisha", name: "Nisha Thakur", preferredOffDays: ["SAT"] }),
      ],
      brandProcesses: [
        brandProcess({
          id: "orbit",
          brandName: "Orbit Audio",
          calendarRule: "SUNDAYS_AND_HOLIDAYS_OFF",
          dayRules: { SAT: 2 },
        }),
      ],
      assignments: [primary("varun", "orbit"), primary("nisha", "orbit")],
    });
    const { conflicts } = generateRoster(input);
    expect(errors(conflicts)).toEqual([]);
    const pref = ofType(conflicts, "PREFERENCE_VIOLATED");
    expect(pref).toHaveLength(4); // one per full week
    expect(pref[0].message).toBe(
      "Nisha Thakur prefers Saturday off but works Sat 9 Jan: Orbit Audio · CS needs 2 people that day (client coverage takes priority).",
    );
  });

  it("F1/F3: leave approved after generation flags the gap and suggests the listed backup first", () => {
    const roster = generateRoster(lumen(true));
    expect(errors(roster.conflicts)).toEqual([]);

    const afterChange = validateRoster(
      lumen(true, { leaves: [leaveOn("priya", "2027-01-20")] }),
      roster.entries,
    );
    const [gap] = errors(afterChange.conflicts);
    expect(gap).toMatchObject({
      type: "OFF_OR_LEAVE_ON_REQUIRED_DAY",
      date: "2027-01-20",
      employeeId: "priya",
    });
    expect(gap.message).toContain("Priya Sharma is on leave");
    expect(gap.candidates[0]).toMatchObject({
      employeeId: "arjun",
      reason: "Listed backup for Lumen Skincare · CS",
    });
  });

  it("F2: when 1 of 3 becomes unavailable, shows whether the remaining team can still cover", () => {
    const kora = (leaves: Leave[]): SchedulerInput =>
      schedulerInput({
        employees: [
          employee({ id: "vikram" }),
          employee({ id: "ananya", name: "Ananya Rao" }),
          employee({ id: "karan" }),
        ],
        brandProcesses: [
          brandProcess({ id: "kora-cs", calendarRule: "SUNDAYS_AND_HOLIDAYS_OFF" }),
          brandProcess({
            id: "kora-acc",
            processCode: "ACC",
            calendarRule: "SUNDAYS_AND_HOLIDAYS_OFF",
          }),
          brandProcess({
            id: "kora-ndr",
            processCode: "NDR",
            calendarRule: "SUNDAYS_AND_HOLIDAYS_OFF",
          }),
        ],
        assignments: [
          primary("vikram", "kora-cs"),
          primary("ananya", "kora-acc"),
          backup("ananya", "kora-cs"),
          primary("karan", "kora-ndr"),
        ],
        leaves,
      });
    const roster = generateRoster(kora([]));
    const after = validateRoster(kora([leaveOn("vikram", "2027-01-12")]), roster.entries);
    const [gap] = errors(after.conflicts);
    expect(gap.brandProcessId).toBe("kora-cs");
    // Ananya is still on duty with room for one more process, so the remaining two can keep cover.
    expect(gap.candidates[0]).toMatchObject({ employeeId: "ananya", capacityLeft: 3 });
    expect(
      after.coverage.filter((c) => c.date === "2027-01-12" && c.status === "MET"),
    ).toHaveLength(2);
  });

  it("D8: says clearly when nobody can fill a gap", () => {
    const input = schedulerInput({
      employees: [employee({ id: "tanvi", name: "Tanvi Kulkarni" })],
      brandProcesses: [brandProcess({ id: "inkwell" })],
      assignments: [primary("tanvi", "inkwell")],
    });
    const gap = errors(generateRoster(input).conflicts)[0];
    expect(gap.candidates).toEqual([]);
    expect(gap.message).toContain("Nobody available can cover it: needs a manager decision");
  });

  it("never suggests someone who is away, at capacity, or on another shift", () => {
    const input = schedulerInput({
      employees: [
        employee({ id: "priya" }),
        employee({ id: "away", role: "floater" }),
        employee({ id: "full", role: "floater", maxBrandProcessesPerDay: 1 }),
        employee({ id: "night", role: "floater" }),
        employee({ id: "free", role: "floater" }),
      ],
      brandProcesses: [
        brandProcess({ id: "cs" }),
        brandProcess({ id: "other" }),
        brandProcess({ id: "late", shift: "NIGHT" }),
      ],
      assignments: [primary("priya", "cs")],
      leaves: [leaveOn("priya", "2027-01-20"), leaveOn("away", "2027-01-20")],
    });
    const entries = [
      work("full", "2027-01-20", ["other"]),
      work("night", "2027-01-20", ["late"]),
      work("free", "2027-01-20", []),
      { ...work("away", "2027-01-20", []), status: "LEAVE" as const },
    ];
    const gap = validateRoster(input, entries).conflicts.find(
      (c) => c.brandProcessId === "cs" && c.date === "2027-01-20",
    )!;
    expect(gap.candidates.map((c) => c.employeeId)).toEqual(["free"]);
  });

  it("never suggests someone on leave, even where the saved roster shows them on a public holiday", () => {
    const roster = generateRoster(lumen(true));
    expect(roster.entries).toContainEqual(
      expect.objectContaining({ employeeId: "arjun", date: "2027-01-26", status: "HOLIDAY" }),
    );
    // Leave approved after generation for both of them on Republic Day.
    const after = validateRoster(
      lumen(true, { leaves: [leaveOn("priya", "2027-01-26"), leaveOn("arjun", "2027-01-26")] }),
      roster.entries,
    );
    const gap = errors(after.conflicts).find((c) => c.date === "2027-01-26")!;
    expect(gap.brandProcessId).toBe("lumen-cs");
    expect(gap.candidates).toEqual([]);
  });

  it("ignores a brand-process paused or deleted after the roster was made", () => {
    const input = schedulerInput({
      employees: [employee({ id: "x", maxBrandProcessesPerDay: 1 })],
      brandProcesses: [
        brandProcess({ id: "a" }),
        brandProcess({ id: "b", processCode: "ACC", active: false }),
      ],
      assignments: [primary("x", "a"), primary("x", "b")],
    });
    // The saved cell still lists "b" (paused) and "gone" (deleted). Neither has a shift or needs
    // cover, so neither may count as a second shift or toward the daily limit of 1.
    const { conflicts } = validateRoster(input, [work("x", "2027-01-05", ["a", "b", "gone"])]);
    expect(ofType(conflicts, "SHIFT_CLASH")).toEqual([]);
    expect(ofType(conflicts, "OVER_CAPACITY")).toEqual([]);
  });

  it("credits no holiday comp-off to someone whose leave for it was approved later", () => {
    const roster = generateRoster(lumen(true));
    const worksRepublicDay = (entries: RosterEntry[]): boolean =>
      earnedCompOffs(entries, JAN_HOLIDAYS).some(
        (c) => c.employeeId === "priya" && c.date === "2027-01-26",
      );
    // Priya is rostered on the 26 Jan holiday, then her leave for it is approved.
    expect(worksRepublicDay(roster.entries)).toBe(true);
    const later = lumen(true, { leaves: [leaveOn("priya", "2027-01-26")] });
    expect(worksRepublicDay(reconcileRoster(later, roster.entries))).toBe(false);
  });

  it("shows a leave approved after generation as Leave, which is what the roster views display", () => {
    // Priya was rostered to work on 20 Jan; then a leave for that day is approved. The saved cell
    // still says WORK, but the reconciled roster (shown in the grid and the CSV) says LEAVE.
    const roster = generateRoster(lumen(true));
    const on20 = (entries: RosterEntry[]): RosterEntry | undefined =>
      entries.find((e) => e.employeeId === "priya" && e.date === "2027-01-20");
    expect(on20(roster.entries)?.status).toBe("WORK");
    const later = lumen(true, { leaves: [leaveOn("priya", "2027-01-20")] });
    expect(on20(reconcileRoster(later, roster.entries))).toMatchObject({
      status: "LEAVE",
      brandProcessIds: [],
    });
  });

  it("is deterministic", () => {
    const input = seedSchedulerInput();
    const roster = generateRoster(input);
    expect(validateRoster(input, [...roster.entries].reverse())).toEqual(
      validateRoster(input, roster.entries),
    );
  });
});

// The real demo data: only the intended gaps should be errors.
describe("validateRoster on the demo dataset (January 2027)", () => {
  const { conflicts } = generateRoster(seedSchedulerInput());

  it("reports exactly the intended errors: Inkwell's 4 uncovered weekly offs, Quill on Sneha's leave and one stretch too long", () => {
    const found = errors(conflicts).map(
      (c) => `${c.date} ${c.type} ${c.message.split(/ needs| works/)[0]}`,
    );
    expect(found).toEqual([
      // Tanvi is Inkwell's only person, so any day she is off is a gap. The limit on days in a row
      // moves her offs off Sunday (a run from the 1st to the 10th would be too long) onto Wednesdays.
      "2027-01-06 OFF_OR_LEAVE_ON_REQUIRED_DAY Inkwell Books · CS",
      // Nikhil carries a brand open every day that only he can staff, so the first day he can be
      // off without leaving a gap is Sunday the 10th: 8 days in a row (the 2nd to the 9th) cannot be
      // avoided, and the error tells the manager who needs a day off or a backup.
      "2027-01-08 TOO_MANY_CONSECUTIVE_DAYS Nikhil Verma",
      "2027-01-13 OFF_OR_LEAVE_ON_REQUIRED_DAY Inkwell Books · CS",
      "2027-01-20 OFF_OR_LEAVE_ON_REQUIRED_DAY Inkwell Books · CS",
      "2027-01-22 OFF_OR_LEAVE_ON_REQUIRED_DAY Quill Stationery · CS",
      "2027-01-26 OFF_OR_LEAVE_ON_REQUIRED_DAY Inkwell Books · CS",
    ]);
    // Every coverage gap comes with someone who could fill it; a rest error has no brand to cover.
    const gaps = errors(conflicts).filter((c) => c.type === "OFF_OR_LEAVE_ON_REQUIRED_DAY");
    expect(gaps.every((c) => c.candidates.length > 0)).toBe(true);
  });

  it("only warns about preferences and multi-brand impact otherwise", () => {
    const warningTypes = new Set(
      conflicts.filter((c) => c.severity === "warning").map((c) => c.type),
    );
    expect(warningTypes).toEqual(new Set(["PREFERENCE_VIOLATED", "MULTI_BRAND_GAP"]));
  });

  // PDF §3F: "approved leaves may change". The roster was generated with Priya Sharma's leave on
  // 18–19 Jan; the leave is then deleted. She must show as free again, not stay on leave.
  describe("an approved leave cancelled after generation", () => {
    const input = seedSchedulerInput();
    const { entries } = generateRoster(input);
    const priya = input.employees.find((e) => e.name === "Priya Sharma")!;
    const cancelled: SchedulerInput = {
      ...input,
      leaves: input.leaves.filter(
        (l) => !(l.employeeId === priya.id && l.startDate === "2027-01-18"),
      ),
    };
    const day = (list: RosterEntry[], date: string): RosterEntry =>
      list.find((e) => e.employeeId === priya.id && e.date === date)!;

    it("frees the person: the day becomes free to cover, with nothing assigned", () => {
      expect(day(entries, "2027-01-18").status).toBe("LEAVE");
      const now = day(reconcileRoster(cancelled, entries), "2027-01-18");
      expect(now.status).toBe("WORK");
      expect(now.brandProcessIds).toEqual([]);
    });

    it("on a public holiday the freed day is a holiday, not work", () => {
      const onHoliday = entries.map((e) =>
        e.employeeId === priya.id && e.date === "2027-01-26"
          ? { ...e, status: "LEAVE" as const, brandProcessIds: [] }
          : e,
      );
      expect(day(reconcileRoster(cancelled, onHoliday), "2027-01-26").status).toBe("HOLIDAY");
    });

    it("keeps a leave the manager set by hand", () => {
      const manual = entries.map((e) =>
        e.employeeId === priya.id && e.date === "2027-01-18" ? { ...e, isManualOverride: true } : e,
      );
      expect(day(reconcileRoster(cancelled, manual), "2027-01-18").status).toBe("LEAVE");
    });

    // Without the leave Priya works 12 days in a row (12–23 Jan). That is real, so it is flagged as
    // an error, and the usual fix (a day off with cover) is offered for it.
    it("reports what follows, with a fix: the stretch is now too long", () => {
      const before = new Set(validateRoster(input, entries).conflicts.map(conflictKey));
      const added = validateRoster(cancelled, entries).conflicts.filter(
        (c) => c.severity === "error" && !before.has(conflictKey(c)),
      );
      expect(added.map((c) => c.type)).toEqual(["TOO_MANY_CONSECUTIVE_DAYS"]);
      expect(added[0].employeeId).toBe(priya.id);
      expect(suggestDayOff(cancelled, entries, added[0]).length).toBeGreaterThan(0);
    });
  });

  // PDF §3F: "brands may introduce new operating requirements". The saved roster is re-checked
  // against the new rule (no rebuild): Bloom Baking Co now wants 2 people on CS, so every day it
  // runs with only one is flagged, naming who covers and who could join.
  it("F3: a brand raising its staffing after generation is flagged with people who could cover", () => {
    const input = seedSchedulerInput();
    const { entries } = generateRoster(input);
    const bloomCs = input.brandProcesses.find(
      (b) => b.brandName === "Bloom Baking Co" && b.processCode === "CS",
    )!;
    const raised: SchedulerInput = {
      ...input,
      brandProcesses: input.brandProcesses.map((b) =>
        b.id === bloomCs.id ? { ...b, minStaff: 2 } : b,
      ),
    };
    const gaps = validateRoster(raised, entries).conflicts.filter(
      (c) => c.brandProcessId === bloomCs.id && c.severity === "error",
    );
    expect(gaps.length).toBeGreaterThan(20);
    expect(gaps.every((c) => c.type === "UNDER_MIN_STAFF")).toBe(true);
    expect(gaps[0].message).toContain("needs 2 people");
    expect(gaps[0].candidates.length).toBeGreaterThan(0);
  });
});
