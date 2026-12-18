// [TEST · engine]
// Order effects of the greedy generator: who is used first when people could cover several
// brand-processes (issues 1–3 of the code review). Each test fails on the old id-order engine.
import { describe, expect, it } from "vitest";
import { weekdayOf } from "../dates";
import { generateRoster } from "../generate";
import {
  backup,
  brandProcess,
  employee,
  entry,
  gaps,
  LONGEST_STRETCH_ALLOWED,
  leave,
  offDays,
  primary,
  schedulerInput,
} from "./fixtures";

// Wednesday 6 Jan 2027: a normal working day, not a holiday.
const WED = "2027-01-06";

describe("scarcest brand-process first", () => {
  it("a person limited to one brand-process a day goes to the solo brand, not the shared one", () => {
    // X is primary on shared "a-shared" (with Y) and on solo "b-solo". "a-shared" sorts first, so
    // the old order gave X to it and left "b-solo" with nobody.
    const roster = generateRoster(
      schedulerInput({
        employees: [
          employee({ id: "x", maxBrandProcessesPerDay: 1 }),
          employee({ id: "y", maxBrandProcessesPerDay: 1 }),
        ],
        brandProcesses: [
          brandProcess({ id: "a-shared", calendarRule: "ALL_DAYS" }),
          brandProcess({ id: "b-solo", processCode: "ACC", calendarRule: "ALL_DAYS" }),
        ],
        assignments: [primary("x", "a-shared"), primary("y", "a-shared"), primary("x", "b-solo")],
      }),
    );
    expect(entry(roster, "x", WED).brandProcessIds).toEqual(["b-solo"]);
    expect(entry(roster, "y", WED).brandProcessIds).toEqual(["a-shared"]);
    expect(gaps(roster).filter((g) => g.startsWith(WED))).toEqual([]);
  });

  it("extra primaries wait until minimums are met, so they do not take a backup's place", () => {
    // "a" needs 1 and has two primaries, p1 and p2. p2 is also the only backup for "z", whose owner
    // is on leave. p2's limit is 1, so they must go to "z": the old order used them as an extra on "a".
    const roster = generateRoster(
      schedulerInput({
        employees: [
          employee({ id: "p1", weeklyOffCount: 0 }),
          employee({ id: "p2", weeklyOffCount: 0, maxBrandProcessesPerDay: 1 }),
          employee({ id: "z-owner", weeklyOffCount: 0 }),
        ],
        brandProcesses: [
          brandProcess({ id: "a", calendarRule: "ALL_DAYS" }),
          brandProcess({ id: "z", processCode: "ACC", calendarRule: "ALL_DAYS" }),
        ],
        assignments: [
          primary("p1", "a"),
          primary("p2", "a"),
          primary("z-owner", "z"),
          backup("p2", "z"),
        ],
        leaves: [leave("z-owner", WED)],
      }),
    );
    expect(entry(roster, "p2", WED).brandProcessIds).toEqual(["z"]);
    expect(gaps(roster).filter((g) => g.startsWith(WED))).toEqual([]);
  });
});

describe("backups keep their closed days open", () => {
  // Lena runs 365-day "lena-cs" alone. Sol is her only backup. Sol and Tom run "sol-cs", which is
  // closed on Sundays, so Sunday is Sol's natural day off. Tom covers sol-cs on weekdays, so Sol
  // could also take a weekday off.
  const team = (lenaPrefers: "SUN"[]) =>
    schedulerInput({
      employees: [
        employee({ id: "lena", preferredOffDays: lenaPrefers }),
        employee({ id: "sol" }),
        employee({ id: "tom" }),
      ],
      brandProcesses: [
        brandProcess({ id: "lena-cs", calendarRule: "ALL_DAYS" }),
        brandProcess({
          id: "sol-cs",
          processCode: "ACC",
          calendarRule: "SUNDAYS_AND_HOLIDAYS_OFF",
        }),
      ],
      assignments: [
        primary("lena", "lena-cs"),
        primary("sol", "sol-cs"),
        primary("tom", "sol-cs"),
        backup("sol", "lena-cs"),
      ],
      // These tests are about who takes Sunday, not about the days-in-a-row limit (which would
      // otherwise stop anyone waiting until Sunday the 10th for a first day off).
      maxConsecutiveWorkDays: LONGEST_STRETCH_ALLOWED,
    });
  const sundays = ["2027-01-10", "2027-01-17", "2027-01-24", "2027-01-31"];

  it("an owner who prefers Sunday gets it, and the backup covers that Sunday", () => {
    // Old engine: Sol's Sunday was booked off before planning, so Lena's Sunday looked like a gap
    // and her off moved to a weekday with a "preference not met" note.
    const roster = generateRoster(team(["SUN"]));
    expect(offDays(roster, "lena")).toEqual(sundays);
    for (const day of sundays) {
      expect(entry(roster, "sol", day).brandProcessIds).toEqual(["lena-cs"]);
    }
    // Sol is not off on any of Lena's Sundays (she may be off on the idle Sunday the 3rd, which
    // nobody needed her on).
    expect(offDays(roster, "sol").some((d) => sundays.includes(d))).toBe(false);
    expect(gaps(roster)).toEqual([]);
    expect(roster.conflicts.filter((c) => c.employeeId === "lena")).toEqual([]);
  });

  it("the backup still takes a Sunday off when nobody needs them", () => {
    const roster = generateRoster(team([]));
    const solOffs = offDays(roster, "sol");
    expect(solOffs.length).toBeGreaterThan(0);
    expect(solOffs.every((d) => weekdayOf(d) === "SUN")).toBe(true);
    expect(gaps(roster)).toEqual([]);
  });
});

describe("a tie between days is not settled against a backup's wish", () => {
  it("the owner with no preference does not take the weekday their backup wants off", () => {
    // The owner is on leave Mon 4 and Tue 5 Jan, so Wednesday is the earliest day left. Every day
    // costs the owner the same (the backup steps in), and an earlier day wins a tie: the old engine
    // gave the owner Wednesday, the one day the backup prefers off.
    const roster = generateRoster(
      schedulerInput({
        employees: [
          employee({ id: "owner" }),
          employee({ id: "helper", role: "floater", preferredOffDays: ["WED"] }),
        ],
        brandProcesses: [brandProcess({ id: "solo", calendarRule: "ALL_DAYS" })],
        assignments: [primary("owner", "solo"), backup("helper", "solo")],
        leaves: [leave("owner", "2027-01-04", "2027-01-05")],
      }),
    );
    expect(entry(roster, "owner", "2027-01-06").status).toBe("WORK");
    expect(entry(roster, "helper", "2027-01-06").status).toBe("WEEKLY_OFF");
    expect(roster.conflicts.filter((c) => c.type === "PREFERENCE_VIOLATED")).toEqual([]);
  });
});

describe("most constrained person plans first", () => {
  it("someone with one day left in a week is not squeezed out by a person who sorts first", () => {
    // z-leave is on leave Tue–Sun of the week of 11 Jan, so Monday is the only day left for their
    // owed weekly off. a-flex has seven days to choose from but sorts first. Planned in id order,
    // a-flex took Monday too and both brand-processes had no one on Monday (3 missing people).
    // Planned most-constrained first, a-flex takes Thursday 14 Jan (a public holiday for "holi",
    // so only 2 are missing, the least that can be done).
    const roster = generateRoster(
      schedulerInput({
        employees: [employee({ id: "a-flex" }), employee({ id: "z-leave" })],
        brandProcesses: [
          brandProcess({ id: "all-1", calendarRule: "ALL_DAYS" }),
          brandProcess({ id: "holi", processCode: "ACC", calendarRule: "HOLIDAYS_OFF" }),
          brandProcess({ id: "all-2", processCode: "RET", calendarRule: "ALL_DAYS" }),
        ],
        assignments: [
          primary("a-flex", "all-1"),
          primary("a-flex", "holi"),
          primary("a-flex", "all-2"),
          primary("z-leave", "all-1"),
          primary("z-leave", "holi"),
          backup("z-leave", "all-2"),
        ],
        leaves: [leave("z-leave", "2027-01-12", "2027-01-22")],
      }),
    );
    expect(offDays(roster, "z-leave")).toContain("2027-01-11");
    const missing = roster.coverage
      .filter((c) => c.date >= "2027-01-11" && c.date <= "2027-01-17")
      .reduce((sum, c) => sum + Math.max(0, c.required - c.assigned.length), 0);
    expect(missing).toBe(2);
  });

  it("is deterministic when the input order is shuffled", () => {
    const base = schedulerInput({
      employees: [employee({ id: "a" }), employee({ id: "b" }), employee({ id: "c" })],
      brandProcesses: [
        brandProcess({ id: "p", calendarRule: "ALL_DAYS" }),
        brandProcess({ id: "q", processCode: "ACC", calendarRule: "SUNDAYS_AND_HOLIDAYS_OFF" }),
      ],
      assignments: [primary("a", "p"), primary("b", "p"), primary("c", "q"), backup("c", "p")],
    });
    const shuffled = {
      ...base,
      employees: [...base.employees].reverse(),
      brandProcesses: [...base.brandProcesses].reverse(),
      assignments: [...base.assignments].reverse(),
    };
    expect(generateRoster(shuffled)).toEqual(generateRoster(base));
  });
});

describe("fair share of backup work (PDF §6)", () => {
  it("two floaters backing up the same brand take turns instead of one doing every day", () => {
    // The owner is on leave for 10 days of a 365-day brand. f1 and f2 are both its backups and have
    // no weekly offs, so either could cover every day: the old order always asked f1 first.
    const roster = generateRoster(
      schedulerInput({
        employees: [
          employee({ id: "owner" }),
          employee({ id: "f1", role: "floater", weeklyOffCount: 0 }),
          employee({ id: "f2", role: "floater", weeklyOffCount: 0 }),
        ],
        brandProcesses: [brandProcess({ id: "bp", calendarRule: "ALL_DAYS" })],
        assignments: [primary("owner", "bp"), backup("f1", "bp"), backup("f2", "bp")],
        leaves: [leave("owner", "2027-01-04", "2027-01-13")],
      }),
    );
    const daysOn = (id: string): number =>
      roster.entries.filter((e) => e.employeeId === id && e.brandProcessIds.includes("bp")).length;
    // Every leave day is covered by exactly one floater, and the days are split evenly.
    expect(gaps(roster).filter((g) => g >= "2027-01-04" && g <= "2027-01-13")).toEqual([]);
    expect(Math.abs(daysOn("f1") - daysOn("f2"))).toBeLessThanOrEqual(1);
    expect(daysOn("f1")).toBeGreaterThan(0);
    expect(daysOn("f2")).toBeGreaterThan(0);
  });

  it("a floater is still asked before an agent, however many days the floater has covered", () => {
    // Fair share only reorders backups of the same kind: the kind order (floaters first) stays.
    const roster = generateRoster(
      schedulerInput({
        employees: [
          employee({ id: "owner" }),
          employee({ id: "a-agent", role: "agent", weeklyOffCount: 0 }),
          employee({ id: "z-floater", role: "floater", weeklyOffCount: 0 }),
        ],
        brandProcesses: [brandProcess({ id: "bp", calendarRule: "ALL_DAYS" })],
        assignments: [primary("owner", "bp"), backup("a-agent", "bp"), backup("z-floater", "bp")],
        leaves: [leave("owner", "2027-01-04", "2027-01-13")],
      }),
    );
    for (const day of ["2027-01-04", "2027-01-08", "2027-01-13"]) {
      expect(entry(roster, "z-floater", day).brandProcessIds).toEqual(["bp"]);
      expect(entry(roster, "a-agent", day).brandProcessIds).toEqual([]);
    }
  });
});
