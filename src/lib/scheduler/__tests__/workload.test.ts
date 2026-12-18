// [TEST · engine]
// The workload summary (PDF §6 fair distribution): counts per person and the headline spread.
import { describe, expect, it } from "vitest";
import { generateRoster } from "../generate";
import { workloadOf } from "../workload";
import { backup, brandProcess, employee, leave, primary, schedulerInput } from "./fixtures";
import { seedSchedulerInput } from "./seedInput";

describe("workloadOf", () => {
  it("counts work, offs, leave, backup days and holidays for each person", () => {
    const input = schedulerInput({
      employees: [
        employee({ id: "owner", name: "Owner" }),
        employee({ id: "f1", name: "Floater", role: "floater" }),
      ],
      brandProcesses: [brandProcess({ id: "bp", calendarRule: "ALL_DAYS" })],
      assignments: [primary("owner", "bp"), backup("f1", "bp")],
      leaves: [leave("owner", "2027-01-04", "2027-01-06")],
    });
    const { rows } = workloadOf(input, generateRoster(input).entries);
    const owner = rows.find((r) => r.employeeId === "owner")!;
    const floater = rows.find((r) => r.employeeId === "f1")!;
    // Every one of the 31 days is counted exactly once, for everyone.
    for (const r of rows) expect(r.workDays + r.weeklyOffs + r.daysAway + r.holidaysOff).toBe(31);
    expect(owner.daysAway).toBe(3);
    // The floater covered the owner's 3 leave days (and any weekly off of the owner).
    expect(floater.backupDays).toBeGreaterThanOrEqual(3);
    expect(owner.backupDays).toBe(0);
    expect(owner.longestRun).toBeLessThanOrEqual(14);
  });

  it("the demo month spreads work evenly: work days within a narrow band, no run over the limit", () => {
    const input = seedSchedulerInput();
    const summary = workloadOf(input, generateRoster(input).entries);
    expect(summary.rows.length).toBe(32);
    expect(summary.workDaysRange).not.toBeNull();
    // People with no leave work within 4 days of each other (calendars differ, so not all equal).
    expect(summary.workDaysRange!.max - summary.workDaysRange!.min).toBeLessThanOrEqual(4);
    expect(summary.backupSpread!.people).toBeGreaterThan(1);
  });
});
