// Form fields of every manageable entity, declared once and used to draw the form (client) and to
// read the submitted FormData (server). Adding a column = adding a line here (S4).

import { WEEKDAYS } from "@/lib/scheduler/types";

export type FieldOption = { value: string; label: string };

type Base = { name: string; label: string; hint?: string };
export type Field =
  | (Base & { kind: "text" | "email" | "date"; required?: boolean })
  | (Base & { kind: "number"; min: number; max: number; required?: boolean })
  | (Base & { kind: "select"; required?: boolean; options?: FieldOption[] })
  | (Base & { kind: "checkbox" | "weekdays" | "dayRules" });

export type FieldValue = string | number | boolean | string[] | Record<string, number> | null;
export type FormValues = Record<string, FieldValue>;
export type FormState = { ok: boolean; message: string } | null;

const opts = (values: readonly string[], label = (v: string): string => v): FieldOption[] =>
  values.map((value) => ({ value, label: label(value) }));
const words = (v: string): string => v.charAt(0) + v.slice(1).toLowerCase().replaceAll("_", " ");

export const ENTITY_FIELDS = {
  employees: [
    { name: "name", label: "Name", kind: "text", required: true },
    { name: "email", label: "Email", kind: "email" },
    { name: "pod_id", label: "Pod", kind: "select", required: true },
    {
      name: "role",
      label: "Role",
      kind: "select",
      required: true,
      options: opts(["agent", "pod_lead", "floater"], words),
    },
    {
      name: "weekly_off_count",
      label: "Weekly offs per week",
      kind: "number",
      min: 0,
      max: 3,
      required: true,
    },
    {
      name: "preferred_off_days",
      label: "Preferred off days",
      kind: "weekdays",
      hint: "A preference: client coverage can override it.",
    },
    {
      name: "max_brand_processes_per_day",
      label: "Max brand-processes per day",
      kind: "number",
      min: 1,
      max: 20,
      required: true,
    },
    { name: "active", label: "Active", kind: "checkbox" },
  ],
  brands: [
    { name: "name", label: "Name", kind: "text", required: true },
    { name: "pod_id", label: "Pod", kind: "select", required: true },
    { name: "active", label: "Active (inactive pauses all its processes)", kind: "checkbox" },
  ],
  processes: [
    {
      name: "code",
      label: "Code",
      kind: "text",
      required: true,
      hint: "Capitals, e.g. CS or COD.",
    },
    { name: "name", label: "Name", kind: "text", required: true },
  ],
  pods: [
    { name: "name", label: "Name", kind: "text", required: true },
    { name: "lead_employee_id", label: "Pod lead", kind: "select" },
  ],
  brand_processes: [
    { name: "brand_id", label: "Brand", kind: "select", required: true },
    { name: "process_id", label: "Process", kind: "select", required: true },
    {
      name: "calendar_rule",
      label: "Operating calendar",
      kind: "select",
      required: true,
      options: [
        { value: "ALL_DAYS", label: "Every day, incl. Sundays and holidays (365)" },
        { value: "HOLIDAYS_OFF", label: "Every day, public holidays off" },
        { value: "SUNDAYS_AND_HOLIDAYS_OFF", label: "Sundays and public holidays off" },
        { value: "CUSTOM", label: "Custom weekdays" },
      ],
    },
    {
      name: "custom_days",
      label: "Custom operating days",
      kind: "weekdays",
      hint: "Only for the custom calendar.",
    },
    {
      name: "custom_holidays_off",
      label: "Custom calendar: public holidays off",
      kind: "checkbox",
    },
    { name: "min_staff", label: "Minimum staff", kind: "number", min: 0, max: 50, required: true },
    {
      name: "day_rules",
      label: "Minimum staff on specific weekdays",
      kind: "dayRules",
      hint: "Leave empty to use the minimum above.",
    },
    {
      name: "shift",
      label: "Shift",
      kind: "text",
      required: true,
      hint: "DAY unless the brand runs another shift.",
    },
    { name: "active", label: "Active", kind: "checkbox" },
  ],
  assignments: [
    { name: "employee_id", label: "Employee", kind: "select", required: true },
    { name: "brand_process_id", label: "Brand-process", kind: "select", required: true },
    {
      name: "kind",
      label: "Kind",
      kind: "select",
      required: true,
      options: opts(["primary", "backup"], words),
    },
  ],
  coverage_overrides: [
    { name: "brand_process_id", label: "Brand-process", kind: "select", required: true },
    { name: "date", label: "Date", kind: "date", required: true },
    {
      name: "min_staff",
      label: "Minimum staff that day (0 = closed)",
      kind: "number",
      min: 0,
      max: 50,
      required: true,
    },
    { name: "note", label: "Note", kind: "text" },
  ],
  holidays: [
    { name: "date", label: "Date", kind: "date", required: true },
    { name: "name", label: "Name", kind: "text", required: true },
  ],
  leaves: [
    { name: "employee_id", label: "Employee", kind: "select", required: true },
    { name: "start_date", label: "From", kind: "date", required: true },
    { name: "end_date", label: "To", kind: "date", required: true },
    {
      name: "type",
      label: "Type",
      kind: "select",
      required: true,
      options: opts(["planned", "sick", "comp_off"], words),
    },
    {
      name: "status",
      label: "Status",
      kind: "select",
      required: true,
      hint: "Only approved leave changes the roster.",
      options: opts(["pending", "approved", "rejected"], words),
    },
    { name: "reason", label: "Reason", kind: "text" },
  ],
  comp_offs: [
    { name: "employee_id", label: "Employee", kind: "select", required: true },
    { name: "earned_on", label: "Earned on", kind: "date", required: true },
    { name: "reason", label: "Reason", kind: "text" },
    { name: "used_on", label: "Use on (creates an approved comp-off leave)", kind: "date" },
  ],
  availability: [
    { name: "employee_id", label: "Employee", kind: "select", required: true },
    { name: "date", label: "Date", kind: "date", required: true },
    { name: "note", label: "Reason", kind: "text", hint: "e.g. training, internet outage" },
  ],
} satisfies Record<string, Field[]>;

export type EntityKey = keyof typeof ENTITY_FIELDS;

export const isRequired = (field: Field): boolean => "required" in field && field.required === true;

/** FormData -> plain values, by field kind. Validation happens afterwards with Zod. */
export function readForm(fields: readonly Field[], form: FormData): FormValues {
  const values: FormValues = {};
  for (const field of fields) {
    const raw = form.get(field.name);
    const text = typeof raw === "string" ? raw.trim() : "";
    switch (field.kind) {
      case "checkbox":
        values[field.name] = form.has(field.name);
        break;
      case "weekdays":
        values[field.name] = form
          .getAll(field.name)
          .filter((v): v is string => typeof v === "string");
        break;
      case "dayRules": {
        const rules: Record<string, number> = {};
        for (const day of WEEKDAYS) {
          const v = form.get(`${field.name}.${day}`);
          if (typeof v === "string" && v.trim() !== "") rules[day] = Number(v);
        }
        values[field.name] = rules;
        break;
      }
      case "number":
        values[field.name] = text === "" ? null : Number(text);
        break;
      default:
        values[field.name] = text === "" ? null : text;
    }
  }
  return values;
}
