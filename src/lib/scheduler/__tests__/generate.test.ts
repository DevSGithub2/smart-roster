// [TEST · unit (Vitest)]
// What: Tests roster generation: single-resource brand (F1), one of three away (F2), weekly offs,
//       preferences vs hard rules (D7), capacity, determinism, and the real demo month.
// Why:  The generator is the core of the assignment; these tests prove it never builds an invalid
//       roster silently.

import { describe, expect, it } from "vitest";
import { weekdayOf, weeksOfMonth } from "../dates";
import { generateRoster } from "../generate";
import type { Assignment, GeneratedRoster, Leave, RosterEntry, SchedulerInput } from "../types";
import { brandProcess, employee, JAN_2027, schedulerInput } from "./fixtures";
import { seedSchedulerInput } from "./seedInput";

// Small helpers to build assignments and leaves and to read results, so each test stays short.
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

const entry = (roster: GeneratedRoster, employeeId: string, date: string): RosterEntry =>
  roster.entries.find((e) => e.employeeId === employeeId && e.date === date)!;
const gaps = (roster: GeneratedRoster): string[] =>
  roster.coverage.filter((c) => c.status !== "MET").map((c) => `${c.date} ${c.brandProcessId}`);
const leave = (employeeId: string, startDate: string, endDate = startDate): Leave => ({
  employeeId,
  startDate,
  endDate,
  type: "planned",
  status: "approved",
});
const offDays = (roster: GeneratedRoster, employeeId: string): string[] =>
  roster.entries
    .filter((e) => e.employeeId === employeeId && e.status === "WEEKLY_OFF")
    .map((e) => e.date);
const fullWeeks = weeksOfMonth(JAN_2027).filter((w) => w.length >= 4);

/** One 365-day brand-process run by Priya, optionally with Arjun (floater) as backup. */
function singleResourceBrand(
  withBackup: boolean,
  extra: Partial<SchedulerInput> = {},
): SchedulerInput {
  return schedulerInput({
    employees: [
      employee({ id: "priya", preferredOffDays: ["SUN"] }),
      employee({ id: "arjun", role: "floater", preferredOffDays: ["WED"] }),
    ],
    brandProcesses: [brandProcess({ id: "lumen-cs", calendarRule: "ALL_DAYS" })],
    assignments: [
      primary("priya", "lumen-cs"),
      ...(withBackup ? [backup("arjun", "lumen-cs")] : []),
    ],
    ...extra,
  });
}

// How to read a test: describe() groups related tests, it() is one test named after the rule it
// proves, and expect(actual).toEqual(expected) fails the test if the two differ. These are small
// hand-made scenarios: each builds just enough data to prove one rule.
describe("generateRoster", () => {
  it("F1: covers a sole employee's leave and weekly offs with the listed backup", () => {
    const roster = generateRoster(
      singleResourceBrand(true, {
        leaves: [
          {
            employeeId: "priya",
            startDate: "2027-01-18",
            endDate: "2027-01-19",
            type: "planned",
            status: "approved",
          },
        ],
      }),
    );
    expect(entry(roster, "priya", "2027-01-18").status).toBe("LEAVE");
    expect(entry(roster, "arjun", "2027-01-18").brandProcessIds).toEqual(["lumen-cs"]);
    expect(gaps(roster)).toEqual([]);
  });

  it("F1: with no backup, leaves the gap open instead of inventing cover", () => {
    const roster = generateRoster(
      singleResourceBrand(false, {
        leaves: [
          {
            employeeId: "priya",
            startDate: "2027-01-18",
            endDate: "2027-01-19",
            type: "planned",
            status: "approved",
          },
        ],
      }),
    );
    const expected = ["2027-01-18", "2027-01-19", ...offDays(roster, "priya")].sort();
    expect(
      gaps(roster)
        .map((g) => g.slice(0, 10))
        .sort(),
    ).toEqual(expected);
    expect(entry(roster, "arjun", "2027-01-18").brandProcessIds).toEqual([]); // not assigned: not set up for it
  });

  it("F2: when 1 of 3 is away, the colleague set up as backup covers, and the third is unaffected", () => {
    const input = schedulerInput({
      employees: [
        employee({ id: "vikram" }),
        employee({ id: "ananya" }),
        employee({ id: "karan", preferredOffDays: ["SUN"] }),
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
      leaves: [
        {
          employeeId: "vikram",
          startDate: "2027-01-11",
          endDate: "2027-01-13",
          type: "planned",
          status: "approved",
        },
      ],
    });
    const roster = generateRoster(input);
    expect(entry(roster, "ananya", "2027-01-12").brandProcessIds.sort()).toEqual([
      "kora-acc",
      "kora-cs",
    ]);
    expect(entry(roster, "karan", "2027-01-12").brandProcessIds).toEqual(["kora-ndr"]);
    expect(gaps(roster)).toEqual([]);
  });

  it("gives exactly one weekly off in every full week, on the preferred day when coverage allows", () => {
    const roster = generateRoster(singleResourceBrand(true));
    for (const week of fullWeeks) {
      const offs = offDays(roster, "priya").filter((d) => week.includes(d));
      expect(offs).toHaveLength(1);
      expect(weekdayOf(offs[0])).toBe("SUN");
    }
    expect(offDays(roster, "priya").some((d) => d <= "2027-01-03")).toBe(false); // 3-day stub week: no off (E4)
  });

  it("D7: required coverage beats a preferred off day, and co-workers are staggered (B6)", () => {
    const roster = generateRoster(
      schedulerInput({
        employees: [
          employee({ id: "ishita", preferredOffDays: ["SUN"] }),
          employee({ id: "rahul", preferredOffDays: ["SUN"] }),
        ],
        brandProcesses: [brandProcess({ id: "tidal-cs", calendarRule: "ALL_DAYS" })],
        assignments: [primary("ishita", "tidal-cs"), primary("rahul", "tidal-cs")],
      }),
    );
    expect(offDays(roster, "ishita").every((d) => weekdayOf(d) === "SUN")).toBe(true);
    expect(offDays(roster, "rahul").some((d) => weekdayOf(d) === "SUN")).toBe(false);
    expect(offDays(roster, "rahul")).toHaveLength(fullWeeks.length);
    expect(gaps(roster)).toEqual([]);
  });

  it("B5: keeps both people working on days that need 2 (no Saturday offs)", () => {
    const roster = generateRoster(
      schedulerInput({
        employees: [
          employee({ id: "varun" }),
          employee({ id: "nisha", preferredOffDays: ["SAT"] }),
        ],
        brandProcesses: [
          brandProcess({
            id: "orbit-cs",
            calendarRule: "SUNDAYS_AND_HOLIDAYS_OFF",
            dayRules: { SAT: 2 },
          }),
        ],
        assignments: [primary("varun", "orbit-cs"), primary("nisha", "orbit-cs")],
      }),
    );
    const saturdays = roster.coverage.filter((c) => weekdayOf(c.date) === "SAT");
    expect(saturdays.every((c) => c.required === 2 && c.status === "MET")).toBe(true);
    expect(offDays(roster, "nisha").every((d) => weekdayOf(d) === "SUN")).toBe(true); // Sunday is free (E3)
  });

  it("E3: Sundays and holidays are off for a Mon–Sat brand, as WEEKLY_OFF and HOLIDAY", () => {
    const roster = generateRoster(
      schedulerInput({
        employees: [employee({ id: "karan" })],
        brandProcesses: [brandProcess({ id: "ndr", calendarRule: "SUNDAYS_AND_HOLIDAYS_OFF" })],
        assignments: [primary("karan", "ndr")],
      }),
    );
    expect(entry(roster, "karan", "2027-01-10").status).toBe("WEEKLY_OFF");
    expect(entry(roster, "karan", "2027-01-26").status).toBe("HOLIDAY");
    expect(offDays(roster, "karan").every((d) => weekdayOf(d) === "SUN")).toBe(true);
  });

  it("never pulls a backup off a weekly off or leave", () => {
    const roster = generateRoster(
      singleResourceBrand(true, {
        leaves: [
          {
            employeeId: "arjun",
            startDate: "2027-01-10",
            endDate: "2027-01-10",
            type: "planned",
            status: "approved",
          },
        ],
      }),
    );
    expect(entry(roster, "arjun", "2027-01-10").status).toBe("LEAVE");
    for (const e of roster.entries.filter((x) => x.status !== "WORK"))
      expect(e.brandProcessIds).toEqual([]);
  });

  it("D2: respects daily capacity, leaving the rest uncovered", () => {
    const roster = generateRoster(
      schedulerInput({
        employees: [employee({ id: "solo", maxBrandProcessesPerDay: 1 })],
        brandProcesses: [brandProcess({ id: "a" }), brandProcess({ id: "b", processCode: "ACC" })],
        assignments: [primary("solo", "a"), primary("solo", "b")],
      }),
    );
    expect(roster.entries.every((e) => e.brandProcessIds.length <= 1)).toBe(true);
    expect(roster.coverage.some((c) => c.brandProcessId === "b" && c.status === "UNCOVERED")).toBe(
      true,
    );
  });

  it("does not put someone on two different shifts in one day", () => {
    const roster = generateRoster(
      schedulerInput({
        employees: [employee({ id: "x" }), employee({ id: "floater", role: "floater" })],
        brandProcesses: [
          brandProcess({ id: "day" }),
          brandProcess({ id: "night", shift: "NIGHT" }),
        ],
        assignments: [primary("x", "day"), primary("floater", "night"), backup("x", "night")],
      }),
    );
    expect(
      roster.entries.some(
        (e) => e.brandProcessIds.includes("day") && e.brandProcessIds.includes("night"),
      ),
    ).toBe(false);
  });

  it("E2/E8: calls a backup in on a holiday only in a week where they still get their weekly off", () => {
    // Week of Mon 25 – Sun 31 Jan: Tue 26 is Republic Day and Priya is on leave, so Lumen needs
    // its backup. Arjun is away Wed–Sun, so Monday becomes Arjun's weekly off and the holiday is worked.
    const mondayFree = generateRoster(
      singleResourceBrand(true, {
        leaves: [leave("priya", "2027-01-26"), leave("arjun", "2027-01-27", "2027-01-31")],
      }),
    );
    expect(entry(mondayFree, "arjun", "2027-01-25").status).toBe("WEEKLY_OFF");
    expect(entry(mondayFree, "arjun", "2027-01-26").brandProcessIds).toEqual(["lumen-cs"]);

    // Away on Monday too: working the holiday would leave Arjun no weekly off that week, so the
    // holiday stays off, and the gap goes to the manager with no one to suggest.
    const awayAllWeek = generateRoster(
      singleResourceBrand(true, {
        leaves: [
          leave("priya", "2027-01-26"),
          leave("arjun", "2027-01-25"),
          leave("arjun", "2027-01-27", "2027-01-31"),
        ],
      }),
    );
    expect(entry(awayAllWeek, "arjun", "2027-01-26").status).toBe("HOLIDAY");
    expect(awayAllWeek.conflicts.filter((c) => c.type === "WEEKLY_OFF_MISSING")).toEqual([]);
    const gap = awayAllWeek.conflicts.find(
      (c) => c.date === "2027-01-26" && c.brandProcessId === "lumen-cs",
    );
    expect(gap).toMatchObject({ severity: "error", candidates: [] });
  });

  it("D2/L5: working a public holiday earns a comp-off", () => {
    const roster = generateRoster(singleResourceBrand(true));
    expect(roster.compOffsEarned).toContainEqual({ employeeId: "priya", date: "2027-01-26" });
  });

  it("L1: ignores pending leave", () => {
    const roster = generateRoster(
      singleResourceBrand(true, {
        leaves: [
          {
            employeeId: "priya",
            startDate: "2027-01-20",
            endDate: "2027-01-20",
            type: "planned",
            status: "pending",
          },
        ],
      }),
    );
    expect(entry(roster, "priya", "2027-01-20").status).toBe("WORK");
  });

  it("W2: keeps manager-locked cells exactly as they are", () => {
    const locked: RosterEntry = {
      employeeId: "priya",
      date: "2027-01-20",
      status: "WEEKLY_OFF",
      brandProcessIds: [],
      isManualOverride: true,
    };
    const roster = generateRoster(singleResourceBrand(true), { lockedEntries: [locked] });
    expect(entry(roster, "priya", "2027-01-20")).toEqual(locked);
    // The locked off counts as that week's weekly off.
    expect(offDays(roster, "priya").filter((d) => d >= "2027-01-18" && d <= "2027-01-24")).toEqual([
      "2027-01-20",
    ]);
  });

  it("W2: leave approved after a manual edit wins over the edit, and the backup steps in", () => {
    const edit: RosterEntry = {
      employeeId: "priya",
      date: "2027-01-20",
      status: "WORK",
      brandProcessIds: ["lumen-cs"],
      isManualOverride: true,
    };
    const roster = generateRoster(
      singleResourceBrand(true, { leaves: [leave("priya", "2027-01-20")] }),
      { lockedEntries: [edit] },
    );
    expect(entry(roster, "priya", "2027-01-20")).toMatchObject({
      status: "LEAVE",
      brandProcessIds: [],
      isManualOverride: false,
    });
    expect(entry(roster, "arjun", "2027-01-20").brandProcessIds).toEqual(["lumen-cs"]);
    expect(gaps(roster)).toEqual([]);
  });

  it("W2: keeps a manual edit but drops a brand-process paused since it was made", () => {
    const input = schedulerInput({
      employees: [employee({ id: "x" })],
      brandProcesses: [
        brandProcess({ id: "a" }),
        brandProcess({ id: "b", processCode: "ACC", active: false }),
      ],
      assignments: [primary("x", "a"), primary("x", "b")],
    });
    // The manager put x on both on 5 Jan; "b" has been paused since.
    const edit: RosterEntry = {
      employeeId: "x",
      date: "2027-01-05",
      status: "WORK",
      brandProcessIds: ["a", "b"],
      isManualOverride: true,
    };
    const roster = generateRoster(input, { lockedEntries: [edit] });
    expect(entry(roster, "x", "2027-01-05")).toEqual({ ...edit, brandProcessIds: ["a"] });
  });

  it("is deterministic: same input in a different order gives the same roster", () => {
    const input = seedSchedulerInput();
    const shuffled: SchedulerInput = {
      ...input,
      employees: [...input.employees].reverse(),
      brandProcesses: [...input.brandProcesses].reverse(),
      assignments: [...input.assignments].reverse(),
    };
    expect(generateRoster(shuffled)).toEqual(generateRoster(input));
  });
});

// The real demo data: checks the same month the deployed app shows.
describe("generateRoster on the demo dataset (January 2027)", () => {
  const input = seedSchedulerInput();
  const roster = generateRoster(input);
  const label = (id: string): string => {
    const bp = input.brandProcesses.find((b) => b.id === id)!;
    return `${bp.brandName} ${bp.processCode}`;
  };

  it("has one entry per employee per day", () => {
    expect(roster.entries).toHaveLength(input.employees.length * 31);
  });

  it("leaves only the intended gaps: Inkwell (no backup) on weekly offs, Quill on Sneha's leave", () => {
    const open = roster.coverage
      .filter((c) => c.status !== "MET")
      .map((c) => `${c.date} ${label(c.brandProcessId)}`);
    expect(open).toEqual([
      "2027-01-10 Inkwell Books CS",
      "2027-01-17 Inkwell Books CS",
      "2027-01-22 Quill Stationery CS",
      "2027-01-24 Inkwell Books CS",
      "2027-01-31 Inkwell Books CS",
    ]);
  });

  it("never exceeds anyone's daily capacity", () => {
    const capacity = new Map(input.employees.map((e) => [e.id, e.maxBrandProcessesPerDay]));
    expect(
      roster.entries.every((e) => e.brandProcessIds.length <= capacity.get(e.employeeId)!),
    ).toBe(true);
  });
});
