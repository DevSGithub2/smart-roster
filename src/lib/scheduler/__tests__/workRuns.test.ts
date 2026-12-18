// [TEST · unit (Vitest)]
// What: Tests the counting of days worked in a row (workRuns.ts): runs inside a month, runs that
//       continue from the end of the previous month, and the holiday rule that uses them.
// Why:  The generator, the validator and the holiday rule all count runs through these functions,
//       so a mistake here would make all three wrong in the same way and no other test would notice.

import { describe, expect, it } from "vitest";
import type { EntryStatus, ISODate, RosterEntry } from "../types";
import { holidayMustStayOff } from "../weeklyOffRule";
import { trailingWorkRuns, workDaysAfter, workDaysBefore, workRuns } from "../workRuns";

const MONTH = "2027-01";

/** A status lookup from a list of dates per status; every other date is plain WORK. */
function statuses(rest: Partial<Record<EntryStatus, ISODate[]>>): (d: ISODate) => EntryStatus {
  const byDate = new Map<ISODate, EntryStatus>();
  for (const [status, dates] of Object.entries(rest))
    for (const date of dates) byDate.set(date, status as EntryStatus);
  return (date) => byDate.get(date) ?? "WORK";
}

describe("workDaysBefore / workDaysAfter", () => {
  const statusOn = statuses({ WEEKLY_OFF: ["2027-01-04", "2027-01-12"] });

  it("counts the working days right before a date, up to the last rest day", () => {
    expect(workDaysBefore(MONTH, 0, "2027-01-12", statusOn)).toBe(7); // 5 Jan – 11 Jan
    expect(workDaysBefore(MONTH, 0, "2027-01-05", statusOn)).toBe(0); // the day after a rest day
  });

  it("counts the working days right after a date, up to the next rest day or the month end", () => {
    expect(workDaysAfter(MONTH, "2027-01-04", statusOn)).toBe(7); // 5 Jan – 11 Jan
    expect(workDaysAfter(MONTH, "2027-01-12", statusOn)).toBe(19); // 13 Jan – 31 Jan
  });

  it("continues into the previous month when the month starts without a rest day", () => {
    expect(workDaysBefore(MONTH, 4, "2027-01-04", statusOn)).toBe(3 + 4); // 1–3 Jan + 4 carried
    // A rest day inside the month stops the count before it reaches the carried days.
    expect(workDaysBefore(MONTH, 4, "2027-01-13", statusOn)).toBe(0);
  });

  it("treats leave, comp-off, unavailable days and holidays as rest, and undecided days as not worked", () => {
    const away = statuses({
      LEAVE: ["2027-01-05"],
      COMP_OFF: ["2027-01-06"],
      UNAVAILABLE: ["2027-01-07"],
      HOLIDAY: ["2027-01-08"],
    });
    expect(workDaysBefore(MONTH, 0, "2027-01-09", away)).toBe(0);
    expect(workDaysBefore(MONTH, 0, "2027-01-09", () => undefined)).toBe(0);
  });
});

describe("workRuns", () => {
  it("lists every run with its first and last day", () => {
    const runs = workRuns(
      MONTH,
      0,
      statuses({ WEEKLY_OFF: ["2027-01-04", "2027-01-11"], LEAVE: ["2027-01-20"] }),
    );
    expect(runs.map((r) => [r.start, r.end, r.days])).toEqual([
      ["2027-01-01", "2027-01-03", 3],
      ["2027-01-05", "2027-01-10", 6],
      ["2027-01-12", "2027-01-19", 8],
      ["2027-01-21", "2027-01-31", 11],
    ]);
  });

  it("adds the carried-in days to the run that touches the first of the month, and only that one", () => {
    const runs = workRuns(MONTH, 4, statuses({ WEEKLY_OFF: ["2027-01-04"] }));
    expect(runs[0]).toEqual({ start: "2026-12-28", end: "2027-01-03", days: 7, carriedIn: 4 });
    expect(runs[1].carriedIn).toBe(0);
  });

  it("does not carry days into a month that starts on a rest day", () => {
    const runs = workRuns(MONTH, 5, statuses({ HOLIDAY: ["2027-01-01"] }));
    expect(runs[0]).toMatchObject({ start: "2027-01-02", carriedIn: 0 });
  });
});

describe("trailingWorkRuns", () => {
  const entry = (employeeId: string, date: ISODate, status: EntryStatus): RosterEntry => ({
    employeeId,
    date,
    status,
    brandProcessIds: [],
    isManualOverride: false,
  });
  const days = (id: string, from: number, to: number, status: EntryStatus): RosterEntry[] =>
    Array.from({ length: to - from + 1 }, (_, i) =>
      entry(id, `2026-12-${String(from + i).padStart(2, "0")}`, status),
    );

  it("counts the days worked in a row up to the last day of the month", () => {
    const entries = [
      ...days("a", 20, 25, "WORK"),
      entry("a", "2026-12-26", "WEEKLY_OFF"),
      ...days("a", 27, 31, "WORK"),
      ...days("b", 25, 31, "WEEKLY_OFF"),
    ];
    expect(trailingWorkRuns(entries, "2026-12-31")).toEqual({ a: 5 });
  });

  it("stops looking back after the carry window", () => {
    expect(trailingWorkRuns(days("a", 1, 31, "WORK"), "2026-12-31")).toEqual({ a: 14 });
  });
});

describe("holidayMustStayOff and the days-in-a-row limit", () => {
  const rest = { maxConsecutiveWorkDays: 6, carriedIn: 0 };
  // Thu 14 Jan is a public holiday. Each person here has their weekly off in that week (Mon 11), so
  // only the length of the stretch around the holiday is in question.
  const around = (nextOff: ISODate) =>
    statuses({
      HOLIDAY: ["2027-01-14"],
      WEEKLY_OFF: ["2027-01-04", "2027-01-11", nextOff],
    });
  const person = { weeklyOffCount: 1 } as Parameters<typeof holidayMustStayOff>[1];

  it("stays off when working it would join two stretches into one over the limit", () => {
    // 12, 13 before + the holiday + 15–19 after (off on the 20th) = 8 days.
    expect(holidayMustStayOff(MONTH, person, "2027-01-14", around("2027-01-20"), rest)).toBe(true);
  });

  it("can be worked when the stretch it makes is within the limit", () => {
    // 12, 13 before + the holiday + 15–17 after (off on the 18th) = 6 days.
    expect(holidayMustStayOff(MONTH, person, "2027-01-14", around("2027-01-18"), rest)).toBe(false);
  });

  it("counts days carried in from the previous month", () => {
    // The 1st holiday with 5 carried-in days and the 2nd–3rd worked: 5 + 1 + 2 = 8 days.
    const status = statuses({ HOLIDAY: ["2027-01-01"], WEEKLY_OFF: ["2027-01-04"] });
    const carry = { maxConsecutiveWorkDays: 6, carriedIn: 5 };
    expect(holidayMustStayOff(MONTH, person, "2027-01-01", status, carry)).toBe(true);
    expect(
      holidayMustStayOff(MONTH, person, "2027-01-01", status, { ...carry, carriedIn: 3 }),
    ).toBe(false);
  });
});
