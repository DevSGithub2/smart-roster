// [TEST · engine]
// What: "Fix all" on the demo month and on a brand nobody else can cover: every kept fix clears its
//       error without creating a new one, the plan is deterministic, each cell is changed once,
//       and an error with no workable fix is left for the manager.
// Why:  PDF §3C/§3D: resolve what can be resolved automatically, never silently make the roster
//       worse, and clearly flag what can't be fixed.

import { describe, expect, it } from "vitest";
import { planFixAll } from "../fixAll";
import { generateRoster } from "../generate";
import { conflictKey } from "../summary";
import type { RosterEntry } from "../types";
import { validateRoster } from "../validate";
import { brandProcess, employee, schedulerInput } from "./fixtures";
import { seedSchedulerInput } from "./seedInput";

/** The roster after the plan's changes are saved as hand edits. */
function applied(entries: RosterEntry[], plan: ReturnType<typeof planFixAll>): RosterEntry[] {
  let next = entries;
  for (const c of plan.changes) {
    const i = next.findIndex((e) => e.employeeId === c.employeeId && e.date === c.date);
    next = next.with(i, { ...c, isManualOverride: true });
  }
  return next;
}

describe("planFixAll on the demo month", () => {
  const input = seedSchedulerInput();
  const { entries } = generateRoster(input);
  const before = validateRoster(input, entries).conflicts.filter((c) => c.severity === "error");
  const plan = planFixAll(input, entries);

  it("fixes the demo's red errors and creates none", () => {
    expect(plan.errorsBefore).toBe(before.length);
    expect(plan.errorsBefore).toBeGreaterThan(0);
    expect(plan.steps.length).toBeGreaterThan(0);
    const after = validateRoster(input, applied(entries, plan)).conflicts.filter(
      (c) => c.severity === "error",
    );
    // Exactly what the plan says is left, and nothing that wasn't an error before.
    expect(after.map(conflictKey).sort()).toEqual(plan.remaining.map(conflictKey).sort());
    const known = new Set(before.map(conflictKey));
    expect(after.every((c) => known.has(conflictKey(c)))).toBe(true);
    expect(after.length).toBeLessThan(before.length);
  });

  it("uses both kinds of fix: a cover person and a day off with cover", () => {
    expect(plan.steps.some((s) => s.kind === "cover")).toBe(true);
    expect(plan.steps.some((s) => s.kind === "dayOff")).toBe(true);
  });

  it("changes each employee-day once, and gives the same plan every time", () => {
    const cells = plan.changes.map((c) => `${c.employeeId}|${c.date}`);
    expect(new Set(cells).size).toBe(cells.length);
    expect(planFixAll(input, entries)).toEqual(plan);
  });
});

describe("planFixAll when nobody can cover", () => {
  it("leaves the error for the manager and changes nothing", () => {
    // One person, one 365-day brand, nobody else: their weekly off is a gap no one can fill.
    const input = schedulerInput({
      employees: [employee({ id: "solo", name: "Solo" })],
      brandProcesses: [brandProcess({ id: "bp-1" })],
      assignments: [{ employeeId: "solo", brandProcessId: "bp-1", kind: "primary" }],
    });
    const { entries } = generateRoster(input);
    const plan = planFixAll(input, entries);
    expect(plan.errorsBefore).toBeGreaterThan(0);
    expect(plan.steps).toEqual([]);
    expect(plan.changes).toEqual([]);
    expect(plan.remaining).toHaveLength(plan.errorsBefore);
  });
});
