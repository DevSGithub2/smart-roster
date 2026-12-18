// [BACKEND · converter (database rows -> engine input)]
// Database rows -> scheduling-engine input. Pure (no I/O), so it can be unit-tested; the loader in
// monthData.ts fetches the rows. This is the only place that knows both shapes.

import { z } from "zod";
import type { MonthKey } from "@/lib/month";
import {
  WEEKDAYS,
  type BrandProcess,
  type SchedulerInput,
  type Weekday,
} from "@/lib/scheduler/types";
import type { Tables } from "./database.types";

// The raw rows of each table, exactly as Supabase returns them.
export type MonthRows = {
  employees: Tables<"employees">[];
  brands: Tables<"brands">[];
  processes: Tables<"processes">[];
  brandProcesses: Tables<"brand_processes">[];
  assignments: Tables<"assignments">[];
  holidays: Tables<"holidays">[];
  coverageOverrides: Tables<"coverage_overrides">[];
  leaves: Tables<"leaves">[];
  availability: Tables<"availability">[];
  // From the company settings and the previous month's roster: not table rows, but they arrive
  // with the rest of the month's data.
  maxConsecutiveWorkDays: number;
  workRunBeforeMonth: Record<string, number>;
};

// day_rules is free-form JSON in the database; only well-formed weekday -> count pairs are used.
const dayRulesSchema = z.partialRecord(z.enum(WEEKDAYS), z.number().int().min(0).max(50));

function parseDayRules(raw: unknown, brandProcessId: string): Partial<Record<Weekday, number>> {
  const parsed = dayRulesSchema.safeParse(raw);
  if (parsed.success) return parsed.data;
  console.warn(
    `Ignoring invalid day_rules on brand_process ${brandProcessId}`,
    parsed.error.issues,
  );
  return {};
}

export function toSchedulerInput(month: MonthKey, rows: MonthRows): SchedulerInput {
  // Lookups so each brand-process can find its brand and its process.
  const brandById = new Map(rows.brands.map((b) => [b.id, b]));
  const processById = new Map(rows.processes.map((p) => [p.id, p]));

  const brandProcesses: BrandProcess[] = [];
  for (const bp of rows.brandProcesses) {
    const brand = brandById.get(bp.brand_id);
    const process = processById.get(bp.process_id);
    // Skip a row whose brand or process no longer exists (defensive; foreign keys normally prevent
    // this).
    if (!brand || !process) continue;
    brandProcesses.push({
      id: bp.id,
      brandId: brand.id,
      brandName: brand.name,
      podId: brand.pod_id,
      processCode: process.code,
      calendarRule: bp.calendar_rule,
      customDays: bp.custom_days ?? [],
      customHolidaysOff: bp.custom_holidays_off,
      minStaff: bp.min_staff,
      dayRules: parseDayRules(bp.day_rules, bp.id),
      shift: bp.shift,
      // A paused brand pauses all its processes.
      active: bp.active && brand.active,
    });
  }

  return {
    month,
    // The rest is a straight rename from database columns (snake_case) to engine fields
    // (camelCase).
    employees: rows.employees.map((e) => ({
      id: e.id,
      name: e.name,
      podId: e.pod_id,
      role: e.role,
      weeklyOffCount: e.weekly_off_count,
      preferredOffDays: e.preferred_off_days,
      maxBrandProcessesPerDay: e.max_brand_processes_per_day,
      active: e.active,
    })),
    brandProcesses,
    assignments: rows.assignments.map((a) => ({
      employeeId: a.employee_id,
      brandProcessId: a.brand_process_id,
      kind: a.kind,
    })),
    holidays: rows.holidays.map((h) => ({ date: h.date, name: h.name })),
    coverageOverrides: rows.coverageOverrides.map((o) => ({
      brandProcessId: o.brand_process_id,
      date: o.date,
      minStaff: o.min_staff,
    })),
    leaves: rows.leaves.map((l) => ({
      employeeId: l.employee_id,
      startDate: l.start_date,
      endDate: l.end_date,
      type: l.type,
      status: l.status,
    })),
    unavailableDays: rows.availability
      .filter((a) => !a.available)
      .map((a) => ({ employeeId: a.employee_id, date: a.date, note: a.note })),
    maxConsecutiveWorkDays: rows.maxConsecutiveWorkDays,
    workRunBeforeMonth: rows.workRunBeforeMonth,
  };
}
