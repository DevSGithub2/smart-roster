// [TEST · unit (Vitest)]
// What: Tests the headline numbers (coverage %, error and warning counts) and the new / resolved
//       conflict diff.
// Why:  A month with any gap must never show 100% coverage.

import { describe, expect, it } from "vitest";
import { generateRoster } from "../generate";
import { conflictKey, diffConflicts, summarize } from "../summary";
import type { Conflict, CoverageCell } from "../types";
import { seedSchedulerInput } from "./seedInput";

const cell = (status: CoverageCell["status"]): CoverageCell => ({
  date: "2027-01-04",
  brandProcessId: "bp",
  required: 1,
  assigned: [],
  status,
});

const conflict = (overrides: Partial<Conflict> = {}): Conflict => ({
  type: "NO_COVERAGE",
  severity: "error",
  date: "2027-01-04",
  brandProcessId: "bp",
  employeeId: null,
  message: "",
  candidates: [],
  ...overrides,
});

// How to read a test: describe() groups related tests, it() is one test named after the rule it
// proves, and expect(actual).toEqual(expected) fails the test if the two differ.
describe("summarize", () => {
  it("rounds coverage down so a month with any gap never shows 100%", () => {
    // 3999 / 4000 = 99.975%: normal rounding would show 100% although one day is short.
    const coverage = [...Array.from({ length: 3999 }, () => cell("MET")), cell("SHORT")];
    expect(summarize(coverage, []).coveragePct).toBe(99.9);
  });

  it("treats a month with nothing to cover as fully covered", () => {
    expect(summarize([], [])).toMatchObject({ coveragePct: 100, requiredDays: 0 });
  });

  it("counts errors and warnings separately", () => {
    const summary = summarize(
      [cell("MET"), cell("UNCOVERED")],
      [conflict(), conflict({ severity: "warning", type: "PREFERENCE_VIOLATED" })],
    );
    expect(summary).toEqual({
      errors: 1,
      warnings: 1,
      coveredDays: 1,
      requiredDays: 2,
      coveragePct: 50,
    });
  });

  it("matches the demo roster's numbers", () => {
    const roster = generateRoster(seedSchedulerInput());
    expect(summarize(roster.coverage, roster.conflicts)).toMatchObject({
      coveredDays: 941,
      requiredDays: 946,
      coveragePct: 99.4,
      // 4 Inkwell offs, Quill on Sneha's leave, and Nikhil's 8 days in a row (the limit on days worked).
      errors: 6,
    });
  });
});

describe("diffConflicts", () => {
  it("reports new and resolved conflicts by type, day and subject", () => {
    // Different sizes on purpose (1 resolved, 2 kept, 3 new) so a mix-up can't pass by chance.
    const resolved = conflict({ date: "2027-01-10" });
    const kept = [conflict({ date: "2027-01-17" }), conflict({ date: "2027-01-24" })];
    const added = ["e1", "e2"].map((employeeId) =>
      conflict({ type: "OFF_OR_LEAVE_ON_REQUIRED_DAY", date: "2027-01-20", employeeId }),
    );
    added.push(conflict({ type: "OVER_CAPACITY", date: "2027-01-20", brandProcessId: null }));
    expect(diffConflicts([resolved, ...kept], [...kept, ...added])).toEqual({
      newConflicts: 3,
      resolvedConflicts: 1,
    });
  });

  it("ignores message wording, so rephrasing is not a change", () => {
    expect(conflictKey(conflict({ message: "a" }))).toBe(conflictKey(conflict({ message: "b" })));
  });
});
