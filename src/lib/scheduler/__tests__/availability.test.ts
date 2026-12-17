// [TEST · unit (Vitest)]
// What: Tests who is away and why: approved leave, pending/rejected leave, comp-offs, unavailable
//       days.
// Why:  Proves C2: approved absences are respected, others are ignored.

import { describe, expect, it } from "vitest";
import { absenceOn, buildAbsences } from "../availability";
import type { Leave } from "../types";
import { employee, schedulerInput } from "./fixtures";

// Helper: an approved planned leave for emp-1 from 11 to 13 January; each test overrides only what
// it checks.
const leave = (overrides: Partial<Leave>): Leave => ({
  employeeId: "emp-1",
  startDate: "2027-01-11",
  endDate: "2027-01-13",
  type: "planned",
  status: "approved",
  ...overrides,
});

// How to read a test: describe() groups related tests, it() is one test named after the rule it
// proves, and expect(actual).toEqual(expected) fails the test if the two differ.
describe("employee absences", () => {
  it("marks every day of an approved leave", () => {
    const absences = buildAbsences(
      schedulerInput({ employees: [employee()], leaves: [leave({})] }),
    );
    expect([...absences.get("emp-1")!.keys()]).toEqual(["2027-01-11", "2027-01-12", "2027-01-13"]);
    expect(absenceOn(absences, "emp-1", "2027-01-12")).toBe("LEAVE");
    expect(absenceOn(absences, "emp-1", "2027-01-14")).toBeUndefined();
  });

  it("ignores pending and rejected leave (L1)", () => {
    const absences = buildAbsences(
      schedulerInput({
        employees: [employee()],
        leaves: [
          leave({ status: "pending" }),
          leave({ status: "rejected", startDate: "2027-01-20", endDate: "2027-01-20" }),
        ],
      }),
    );
    expect(absences.size).toBe(0);
  });

  it("treats sick leave as leave and an approved comp-off as COMP_OFF", () => {
    const absences = buildAbsences(
      schedulerInput({
        employees: [employee()],
        leaves: [
          leave({ type: "sick", startDate: "2027-01-06", endDate: "2027-01-06" }),
          leave({ type: "comp_off", startDate: "2027-01-08", endDate: "2027-01-08" }),
        ],
      }),
    );
    expect(absenceOn(absences, "emp-1", "2027-01-06")).toBe("LEAVE");
    expect(absenceOn(absences, "emp-1", "2027-01-08")).toBe("COMP_OFF");
  });

  it("marks ad-hoc unavailable days (L3)", () => {
    const absences = buildAbsences(
      schedulerInput({
        employees: [employee()],
        unavailableDays: [{ employeeId: "emp-1", date: "2027-01-20", note: "Training" }],
      }),
    );
    expect(absenceOn(absences, "emp-1", "2027-01-20")).toBe("UNAVAILABLE");
  });

  it("keeps only the days of a cross-month leave that fall in this month", () => {
    const absences = buildAbsences(
      schedulerInput({
        employees: [employee()],
        leaves: [leave({ startDate: "2026-12-30", endDate: "2027-01-02" })],
      }),
    );
    expect([...absences.get("emp-1")!.keys()]).toEqual(["2027-01-01", "2027-01-02"]);
  });

  it("shows the stronger reason when records overlap", () => {
    const absences = buildAbsences(
      schedulerInput({
        employees: [employee()],
        leaves: [leave({ startDate: "2027-01-20", endDate: "2027-01-20" })],
        unavailableDays: [{ employeeId: "emp-1", date: "2027-01-20", note: null }],
      }),
    );
    expect(absenceOn(absences, "emp-1", "2027-01-20")).toBe("LEAVE");
  });

  it("ignores inactive employees", () => {
    const absences = buildAbsences(
      schedulerInput({ employees: [employee({ active: false })], leaves: [leave({})] }),
    );
    expect(absences.size).toBe(0);
  });
});
