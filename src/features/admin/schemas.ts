// [BRIDGE · input validation (Zod)]
// What: Zod rules for every management form (employee, brand, leave…), with messages written for
//       the manager.
// Why:  Server-side validation of every input (CLAUDE.md §10). The database re-checks with
//       constraints as a second line of defence.

import { z } from "zod";
import { WEEKDAYS } from "@/lib/scheduler/types";
import type { EntityKey } from "./fields";

// Server-side validation of every management form (CLAUDE.md §10). Messages are written for the
// manager. The database re-checks the same rules with constraints, as a second line of defence.

// Reusable building blocks, so the same rule (and the same message) is used in every form.
const name = z.string({ error: "Name is required." }).min(1, "Name is required.").max(80);
const id = (what: string) => z.uuid({ error: `Choose ${what}.` });
const date = (what: string) => z.iso.date({ error: `${what} must be a date.` });
const optionalText = z.string().max(200).nullable();
const weekdays = z.array(z.enum(WEEKDAYS));
const staff = z.number({ error: "Minimum staff must be a number." }).int().min(0).max(50);

export const ENTITY_SCHEMAS = {
  // One schema per entity, mirroring that table's columns and rules.
  employees: z.object({
    name,
    email: z.email({ error: "Email is not valid." }).nullable(),
    pod_id: id("a pod"),
    role: z.enum(["agent", "pod_lead", "floater"]),
    weekly_off_count: z.number().int().min(0, "0–3 weekly offs.").max(3, "0–3 weekly offs."),
    preferred_off_days: weekdays,
    max_brand_processes_per_day: z.number().int().min(1, "At least 1.").max(20, "At most 20."),
    active: z.boolean(),
  }),
  brands: z.object({ name, pod_id: id("a pod"), active: z.boolean() }),
  processes: z.object({
    code: z
      .string({ error: "Code is required." })
      .transform((v) => v.toUpperCase())
      .pipe(z.string().regex(/^[A-Z][A-Z0-9_]{1,11}$/, "Code: 2–12 capitals, digits or _.")),
    name,
  }),
  pods: z.object({ name, lead_employee_id: z.uuid().nullable() }),
  brand_processes: z
    .object({
      brand_id: id("a brand"),
      process_id: id("a process"),
      calendar_rule: z.enum(["ALL_DAYS", "HOLIDAYS_OFF", "SUNDAYS_AND_HOLIDAYS_OFF", "CUSTOM"]),
      custom_days: weekdays,
      custom_holidays_off: z.boolean(),
      min_staff: staff,
      day_rules: z.partialRecord(z.enum(WEEKDAYS), staff),
      shift: z
        .string({ error: "Shift is required." })
        .transform((v) => v.toUpperCase())
        .pipe(z.string().regex(/^[A-Z][A-Z0-9_]{0,15}$/, "Shift: capitals, e.g. DAY.")),
      active: z.boolean(),
    })
    // Rules that involve several fields go in .refine(): a CUSTOM calendar needs at least one day.
    .refine((v) => v.calendar_rule !== "CUSTOM" || v.custom_days.length > 0, {
      error: "A custom calendar needs at least one operating day.",
    })
    // custom_days only means something for CUSTOM; null keeps the stored row tidy.
    .transform((v) => ({ ...v, custom_days: v.calendar_rule === "CUSTOM" ? v.custom_days : null })),
  assignments: z.object({
    employee_id: id("an employee"),
    brand_process_id: id("a brand-process"),
    kind: z.enum(["primary", "backup"]),
  }),
  coverage_overrides: z.object({
    brand_process_id: id("a brand-process"),
    date: date("Date"),
    min_staff: staff,
    note: optionalText,
  }),
  holidays: z.object({ date: date("Date"), name }),
  leaves: z
    .object({
      employee_id: id("an employee"),
      start_date: date("From"),
      end_date: date("To"),
      type: z.enum(["planned", "sick", "comp_off"]),
      status: z.enum(["pending", "approved", "rejected"]),
      reason: optionalText,
    })
    .refine((v) => v.end_date >= v.start_date, { error: "The leave ends before it starts." }),
  comp_offs: z
    .object({
      employee_id: id("an employee"),
      earned_on: date("Earned on"),
      reason: optionalText,
      used_on: date("Use on").nullable(),
    })
    .refine((v) => !v.used_on || v.used_on > v.earned_on, {
      error: "A comp-off can only be used after the day it was earned.",
    }),
  availability: z
    .object({ employee_id: id("an employee"), date: date("Date"), note: optionalText })
    // This form records days someone can NOT work (ASSUMPTIONS L3).
    .transform((v) => ({ ...v, available: false })),
} satisfies Record<EntityKey, z.ZodType>;

// The company-wide settings form (a single record, so it is not one of the entities above). The
// range matches the database check, which is the second line of defence: 2 days would be almost no
// work at all, and more than two weeks without a rest day is not a limit worth having.
export const companySettingsSchema = z.object({
  max_consecutive_work_days: z
    .number({ error: "Enter a number of days." })
    .int("Enter a whole number of days.")
    .min(2, "At least 2 days.")
    .max(14, "At most 14 days."),
});
