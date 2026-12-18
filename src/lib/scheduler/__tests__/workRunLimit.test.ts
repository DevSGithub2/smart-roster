// [TEST · unit (Vitest)]
// What: Tests the limit on days worked in a row (ASSUMPTIONS E9) end to end in the engine: the
//       validator reports a too-long stretch, the generator avoids one when it can, and a note
//       about a missed preference names the limit as the reason when it is.
// Why:  The limit is a hard rule that can contradict a preference or coverage, so each side of
//       that has to be pinned down by a test.

import { describe, expect, it } from "vitest";
import { monthDays } from "../dates";
import { generateRoster } from "../generate";
import type { Conflict, EntryStatus, ISODate, RosterEntry, SchedulerInput } from "../types";
import { validateRoster } from "../validate";
import { seedSchedulerInput } from "./seedInput";
import { workRuns } from "../workRuns";
import {
  backup,
  brandProcess,
  employee,
  entry,
  gaps,
  JAN_2027,
  primary,
  schedulerInput,
} from "./fixtures";

const tooLong = (conflicts: Conflict[]): Conflict[] =>
  conflicts.filter((c) => c.type === "TOO_MANY_CONSECUTIVE_DAYS");

/** Entries for one person, WORK every day except the given dates (which get the given status). */
function month(employeeId: string, off: Partial<Record<EntryStatus, ISODate[]>>): RosterEntry[] {
  const byDate = new Map<ISODate, EntryStatus>();
  for (const [status, dates] of Object.entries(off))
    for (const date of dates) byDate.set(date, status as EntryStatus);
  return monthDays(JAN_2027).map((date) => ({
    employeeId,
    date,
    status: byDate.get(date) ?? "WORK",
    brandProcessIds: [],
    isManualOverride: false,
  }));
}

/** The longest run of working days anyone has in a generated roster (inside the month). */
function longestRun(entries: RosterEntry[], employeeId: string, carriedIn = 0): number {
  const own = new Map(entries.filter((e) => e.employeeId === employeeId).map((e) => [e.date, e]));
  const runs = workRuns(JAN_2027, carriedIn, (d) => own.get(d)?.status);
  return Math.max(0, ...runs.map((r) => r.days));
}

describe("the validator reports a stretch over the limit", () => {
  const one = (overrides: Partial<SchedulerInput> = {}): SchedulerInput =>
    schedulerInput({
      employees: [employee({ id: "x", name: "Xavier Fernandes" })],
      ...overrides,
    });

  it("flags a 12-day stretch once, dated on the first day over the limit, naming the person", () => {
    // Off on the 13th, 20th and 27th: the 1st–12th is 12 days in a row, the rest are 6 or fewer.
    const entries = month("x", { WEEKLY_OFF: ["2027-01-13", "2027-01-20", "2027-01-27"] });
    const found = tooLong(validateRoster(one(), entries).conflicts);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ severity: "error", employeeId: "x", date: "2027-01-07" });
    expect(found[0].message).toContain("Xavier Fernandes works 12 days in a row");
    expect(found[0].message).toContain("over the limit of 6");
  });

  it("allows exactly the limit", () => {
    const entries = month("x", {
      WEEKLY_OFF: ["2027-01-07", "2027-01-14", "2027-01-21", "2027-01-28"],
    });
    expect(tooLong(validateRoster(one(), entries).conflicts)).toEqual([]);
  });

  it("counts the days worked at the end of the previous month", () => {
    // 4 days carried in + the 1st–3rd = 7 days before the off on Monday the 4th.
    const entries = month("x", {
      WEEKLY_OFF: ["2027-01-04", "2027-01-11", "2027-01-18", "2027-01-25"],
    });
    const input = one({ workRunBeforeMonth: { x: 4 } });
    const found = tooLong(validateRoster(input, entries).conflicts);
    expect(found).toHaveLength(1);
    expect(found[0].date).toBe("2027-01-03");
    expect(found[0].message).toContain("counting 4 days at the end of the previous month");
    // Without the earlier days the same roster is fine.
    expect(tooLong(validateRoster(one(), entries).conflicts)).toEqual([]);
  });

  it("treats leave, a comp-off and a public holiday as rest that ends a stretch", () => {
    const entries = month("x", {
      LEAVE: ["2027-01-06"],
      COMP_OFF: ["2027-01-13"],
      HOLIDAY: ["2027-01-20"],
      WEEKLY_OFF: ["2027-01-27"],
    });
    // The leave and comp-off are on record, as they are when the generator writes them (a saved
    // absence with no record behind it is treated as cancelled, and the person as working).
    const input = one({
      leaves: [
        {
          employeeId: "x",
          startDate: "2027-01-06",
          endDate: "2027-01-06",
          type: "planned",
          status: "approved",
        },
        {
          employeeId: "x",
          startDate: "2027-01-13",
          endDate: "2027-01-13",
          type: "comp_off",
          status: "approved",
        },
      ],
    });
    expect(tooLong(validateRoster(input, entries).conflicts)).toEqual([]);
  });

  it("uses the limit set for the company", () => {
    // Offs every 7th day: stretches of 6 days (and 3 at the end).
    const entries = month("x", {
      WEEKLY_OFF: ["2027-01-07", "2027-01-14", "2027-01-21", "2027-01-28"],
    });
    expect(tooLong(validateRoster(one({ maxConsecutiveWorkDays: 6 }), entries).conflicts)).toEqual(
      [],
    );
    // At a limit of 5, the four stretches of 6 days are each over it.
    expect(
      tooLong(validateRoster(one({ maxConsecutiveWorkDays: 5 }), entries).conflicts),
    ).toHaveLength(4);
  });
});

describe("the generator avoids a stretch over the limit when it can", () => {
  // Two people share a 365-day brand-process, so either one can be off on any day.
  const pair = (overrides: Partial<SchedulerInput> = {}): SchedulerInput =>
    schedulerInput({
      // Both want Sunday, which is a long wait from the 1st: the limit, not the preference, decides.
      employees: [
        employee({ id: "a", preferredOffDays: ["SUN"] }),
        employee({ id: "b", preferredOffDays: ["SUN"] }),
      ],
      brandProcesses: [brandProcess({ id: "cs", calendarRule: "ALL_DAYS" })],
      assignments: [primary("a", "cs"), primary("b", "cs")],
      ...overrides,
    });

  it("gives everyone a day off often enough, with no gap", () => {
    const roster = generateRoster(pair());
    expect(gaps(roster)).toEqual([]);
    expect(tooLong(roster.conflicts)).toEqual([]);
    expect(longestRun(roster.entries, "a")).toBeLessThanOrEqual(6);
    expect(longestRun(roster.entries, "b")).toBeLessThanOrEqual(6);
  });

  it("brings the first day off forward when days were already worked at the end of last month", () => {
    // a has worked 3 days up to 31 Dec, then the 1st–3rd: the 4th has to be off, though a would
    // rather have Sunday.
    const roster = generateRoster(pair({ workRunBeforeMonth: { a: 3 } }));
    expect(entry(roster, "a", "2027-01-04").status).toBe("WEEKLY_OFF");
    expect(tooLong(roster.conflicts)).toEqual([]);
    expect(gaps(roster)).toEqual([]);
  });

  it("treats a public holiday on a closed brand as a rest day", () => {
    const roster = generateRoster(
      schedulerInput({
        employees: [employee({ id: "owner" }), employee({ id: "helper", role: "floater" })],
        brandProcesses: [brandProcess({ id: "cs", calendarRule: "HOLIDAYS_OFF" })],
        assignments: [primary("owner", "cs"), backup("helper", "cs")],
      }),
    );
    expect(entry(roster, "owner", "2027-01-14").status).toBe("HOLIDAY");
    expect(tooLong(roster.conflicts)).toEqual([]);
  });

  it("D7: coverage wins over the limit, and the stretch is reported rather than hidden", () => {
    // Xena is alone on a brand open every day; her only backup, Yuri, is on leave until Saturday
    // the 9th. Any weekday off for Xena before Sunday the 10th would leave the brand uncovered, so
    // her first off is the 10th: 9 days in a row. The roster has no gap, and the error says so.
    const roster = generateRoster(
      schedulerInput({
        employees: [
          employee({ id: "xena", name: "Xena Dsouza" }),
          employee({ id: "yuri", role: "floater" }),
        ],
        brandProcesses: [brandProcess({ id: "cs", calendarRule: "ALL_DAYS" })],
        assignments: [primary("xena", "cs"), backup("yuri", "cs")],
        leaves: [
          {
            employeeId: "yuri",
            startDate: "2027-01-01",
            endDate: "2027-01-09",
            type: "planned",
            status: "approved",
          },
        ],
      }),
    );
    expect(entry(roster, "xena", "2027-01-10").status).toBe("WEEKLY_OFF");
    const found = tooLong(roster.conflicts);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ severity: "error", employeeId: "xena" });
    expect(found[0].message).toContain("Xena Dsouza works 9 days in a row");
    expect(gaps(roster).filter((g) => g.startsWith("2027-01-0"))).toEqual([]);
  });
});

describe("the note about a missed preference names the limit when it is the reason", () => {
  // Two people on a 365-day brand: coverage is no obstacle, so any missed preference is down to the
  // days-in-a-row limit. Sunday the 10th would be the 10th day in a row after the 1st.
  const roster = generateRoster(
    schedulerInput({
      employees: [
        employee({ id: "sunny", name: "Sunny Rao", preferredOffDays: ["SUN"] }),
        employee({ id: "other" }),
      ],
      brandProcesses: [brandProcess({ id: "cs", calendarRule: "ALL_DAYS" })],
      assignments: [primary("sunny", "cs"), primary("other", "cs")],
    }),
  );
  const notes = roster.conflicts.filter(
    (c) => c.type === "PREFERENCE_VIOLATED" && c.employeeId === "sunny",
  );

  it("explains that the company limit, not client coverage, kept them from Sunday", () => {
    expect(notes.length).toBeGreaterThan(0);
    for (const note of notes) {
      expect(note.severity).toBe("warning");
      expect(note.message).toContain("days in a row without a rest day (the company limit)");
      expect(note.message).not.toContain("client coverage");
    }
  });

  it("is only a note: the roster is valid", () => {
    expect(gaps(roster)).toEqual([]);
    expect(tooLong(roster.conflicts)).toEqual([]);
    // They did get days off, just not on the Sundays that would have made the stretch too long.
    expect(
      roster.entries.filter((e) => e.employeeId === "sunny" && e.status === "WEEKLY_OFF").length,
    ).toBeGreaterThanOrEqual(4);
  });
});

describe("when coverage and the limit both explain a missed preference", () => {
  it("names client coverage, the stronger reason (demo: Nisha on Orbit Audio's Saturdays)", () => {
    const { conflicts } = generateRoster(seedSchedulerInput());
    const notes = conflicts.filter(
      (c) => c.type === "PREFERENCE_VIOLATED" && c.message.startsWith("Nisha Thakur"),
    );
    // Orbit Audio needs both its people every Saturday, whichever way the weeks fall.
    expect(notes.length).toBeGreaterThan(0);
    for (const note of notes) expect(note.message).toContain("Orbit Audio · CS needs 2 people");
  });
});
