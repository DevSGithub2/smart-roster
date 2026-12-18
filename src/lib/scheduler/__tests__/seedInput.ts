// [TEST · helper]
// Test helper: turns the demo seed (src/server/seed) into engine input, so tests can run the real
// scheduler on the real demo data. The service layer does the same mapping from database rows.
import { buildSeed } from "@/server/seed/buildSeed";
import type { SchedulerInput, Weekday } from "../types";

export function seedSchedulerInput(month = "2027-01"): SchedulerInput {
  const seed = buildSeed();
  const processCode = new Map(seed.processes.map((p) => [p.id!, p.code]));
  const brandName = new Map(seed.brands.map((b) => [b.id!, b.name]));
  const brandPod = new Map(seed.brands.map((b) => [b.id!, b.pod_id]));
  return {
    month,
    employees: seed.employees.map((e) => ({
      id: e.id!,
      name: e.name,
      podId: e.pod_id,
      role: e.role!,
      weeklyOffCount: e.weekly_off_count!,
      preferredOffDays: e.preferred_off_days!,
      maxBrandProcessesPerDay: e.max_brand_processes_per_day!,
      active: true,
    })),
    brandProcesses: seed.brand_processes.map((bp) => ({
      id: bp.id!,
      brandId: bp.brand_id,
      brandName: brandName.get(bp.brand_id)!,
      podId: brandPod.get(bp.brand_id)!,
      processCode: processCode.get(bp.process_id)!,
      calendarRule: bp.calendar_rule!,
      customDays: bp.custom_days ?? [],
      customHolidaysOff: bp.custom_holidays_off ?? true,
      minStaff: bp.min_staff!,
      dayRules: bp.day_rules as Partial<Record<Weekday, number>>,
      shift: bp.shift ?? "DAY",
      active: true,
    })),
    assignments: seed.assignments.map((a) => ({
      employeeId: a.employee_id,
      brandProcessId: a.brand_process_id,
      kind: a.kind!,
    })),
    holidays: seed.holidays.map((h) => ({ date: h.date, name: h.name })),
    coverageOverrides: seed.coverage_overrides.map((o) => ({
      brandProcessId: o.brand_process_id,
      date: o.date,
      minStaff: o.min_staff,
    })),
    leaves: seed.leaves.map((l) => ({
      employeeId: l.employee_id,
      startDate: l.start_date,
      endDate: l.end_date,
      type: l.type!,
      status: l.status!,
    })),
    unavailableDays: seed.availability.map((a) => ({
      employeeId: a.employee_id,
      date: a.date,
      note: a.note ?? null,
    })),
    // The company default, and no earlier roster to carry days in from.
    maxConsecutiveWorkDays: 6,
    workRunBeforeMonth: {},
  };
}
