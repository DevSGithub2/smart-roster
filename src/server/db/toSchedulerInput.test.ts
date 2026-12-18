// [TEST · unit (Vitest)]
// What: Tests converting database rows into engine input (inactive records, day rules, leave
//       statuses).
// Why:  This converter is the only place that knows both shapes, so mistakes here would mislead the
//       engine.

import { describe, expect, it, vi } from "vitest";
import { toSchedulerInput, type MonthRows } from "./toSchedulerInput";

const CREATED = "2026-12-01T00:00:00Z";

// Helper: one small set of database rows (as Supabase returns them); tests override parts of it.
function rows(overrides: Partial<MonthRows> = {}): MonthRows {
  return {
    employees: [
      {
        id: "e1",
        name: "Asha",
        email: null,
        pod_id: "pod-1",
        role: "agent",
        weekly_off_count: 1,
        preferred_off_days: ["SUN"],
        max_brand_processes_per_day: 3,
        active: true,
        created_at: CREATED,
      },
    ],
    brands: [{ id: "b1", name: "Lumen", pod_id: "pod-1", active: true, created_at: CREATED }],
    processes: [{ id: "p1", code: "CS", name: "Customer Support", created_at: CREATED }],
    brandProcesses: [
      {
        id: "bp1",
        brand_id: "b1",
        process_id: "p1",
        calendar_rule: "ALL_DAYS",
        custom_days: null,
        custom_holidays_off: true,
        min_staff: 1,
        day_rules: { SAT: 2 },
        shift: "DAY",
        active: true,
        created_at: CREATED,
      },
    ],
    assignments: [
      {
        id: "a1",
        employee_id: "e1",
        brand_process_id: "bp1",
        kind: "primary",
        created_at: CREATED,
      },
    ],
    holidays: [{ id: "h1", date: "2027-01-26", name: "Republic Day", created_at: CREATED }],
    coverageOverrides: [],
    leaves: [],
    availability: [],
    maxConsecutiveWorkDays: 6,
    workRunBeforeMonth: {},
    ...overrides,
  };
}

// How to read a test: describe() groups related tests, it() is one test named after the rule it
// proves, and expect(actual).toEqual(expected) fails the test if the two differ.
describe("toSchedulerInput", () => {
  it("maps database rows to engine input", () => {
    const input = toSchedulerInput("2027-01", rows());
    expect(input.employees[0]).toEqual({
      id: "e1",
      name: "Asha",
      podId: "pod-1",
      role: "agent",
      weeklyOffCount: 1,
      preferredOffDays: ["SUN"],
      maxBrandProcessesPerDay: 3,
      active: true,
    });
    expect(input.brandProcesses[0]).toMatchObject({
      id: "bp1",
      brandName: "Lumen",
      podId: "pod-1",
      processCode: "CS",
      customDays: [],
      dayRules: { SAT: 2 },
    });
    expect(input.assignments).toEqual([
      { employeeId: "e1", brandProcessId: "bp1", kind: "primary" },
    ]);
    expect(input.holidays).toEqual([{ date: "2027-01-26", name: "Republic Day" }]);
  });

  it("pauses every process of a paused brand", () => {
    const input = toSchedulerInput(
      "2027-01",
      rows({
        brands: [{ id: "b1", name: "Lumen", pod_id: "pod-1", active: false, created_at: CREATED }],
      }),
    );
    expect(input.brandProcesses[0].active).toBe(false);
  });

  it("ignores malformed day rules instead of failing the whole month", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const base = rows();
    const input = toSchedulerInput(
      "2027-01",
      rows({ brandProcesses: [{ ...base.brandProcesses[0], day_rules: { SAT: "two" } }] }),
    );
    expect(input.brandProcesses[0].dayRules).toEqual({});
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  it("passes the days-in-a-row limit and the days carried in from last month to the engine", () => {
    const input = toSchedulerInput(
      "2027-01",
      rows({ maxConsecutiveWorkDays: 5, workRunBeforeMonth: { e1: 3 } }),
    );
    expect(input.maxConsecutiveWorkDays).toBe(5);
    expect(input.workRunBeforeMonth).toEqual({ e1: 3 });
  });

  it("only treats availability rows marked unavailable as days off", () => {
    const input = toSchedulerInput(
      "2027-01",
      rows({
        availability: [
          {
            id: "v1",
            employee_id: "e1",
            date: "2027-01-05",
            available: false,
            note: "Training",
            created_at: CREATED,
          },
          {
            id: "v2",
            employee_id: "e1",
            date: "2027-01-06",
            available: true,
            note: null,
            created_at: CREATED,
          },
        ],
      }),
    );
    expect(input.unavailableDays).toEqual([
      { employeeId: "e1", date: "2027-01-05", note: "Training" },
    ]);
  });
});
