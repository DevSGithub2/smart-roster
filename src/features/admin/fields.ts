// [SHARED HELPER]
// Form fields of every manageable entity, declared once and used to draw the form (client) and to
// read the submitted FormData (server). Adding a column = adding a line here (S4).

import { humanize } from "@/lib/labels";
import { WEEKDAYS } from "@/lib/scheduler/types";

export type FieldOption = { value: string; label: string };

// Every field has a name (the database column), a label, and an optional hint shown under it.
type Base = { name: string; label: string; hint?: string };
// The field kinds. text / email / date: a text box. number: with min and max. select: a dropdown.
// checkbox. weekdays: seven tick boxes. dayRules: seven number boxes, one per weekday.
export type Field =
  | (Base & { kind: "text" | "email" | "date"; required?: boolean })
  | (Base & { kind: "number"; min: number; max: number; required?: boolean })
  | (Base & { kind: "select"; required?: boolean; options?: FieldOption[] })
  | (Base & { kind: "checkbox" | "weekdays" | "dayRules" });

export type FieldValue = string | number | boolean | string[] | Record<string, number> | null;
export type FormValues = Record<string, FieldValue>;
export type FormState = { ok: boolean; message: string } | null;

// Turn a list of values into dropdown options, with an optional label function.
const opts = (values: readonly string[], label = (v: string): string => v): FieldOption[] =>
  values.map((value) => ({ value, label: label(value) }));

// The forms themselves, one list per entity. Dropdowns that need data (pods, employees…) get their
// options from the page at run time.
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
      options: opts(["agent", "pod_lead", "floater"], humanize),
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
      options: opts(["primary", "backup"], humanize),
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
      options: opts(["planned", "sick", "comp_off"], humanize),
    },
    {
      name: "status",
      label: "Status",
      kind: "select",
      required: true,
      hint: "Only approved leave changes the roster.",
      options: opts(["pending", "approved", "rejected"], humanize),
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

// The company-wide settings form: one record, so it has its own field list instead of an entity.
export const SETTINGS_FIELDS: Field[] = [
  {
    name: "max_consecutive_work_days",
    label: "Most days in a row anyone may work",
    kind: "number",
    min: 2,
    max: 14,
    required: true,
    hint: "A longer stretch is an error on the roster. Regenerate to re-plan the offs around it.",
  },
];

export type EntityKey = keyof typeof ENTITY_FIELDS;

export const isRequired = (field: Field): boolean => "required" in field && field.required === true;

/** FormData -> plain values, by field kind. Validation happens afterwards with Zod. */
export function readForm(fields: readonly Field[], form: FormData): FormValues {
  const values: FormValues = {};
  for (const field of fields) {
    // For each field, read its value according to its kind. Empty text becomes null.
    const raw = form.get(field.name);
    const text = typeof raw === "string" ? raw.trim() : "";
    switch (field.kind) {
      // A checkbox is only sent when it's ticked.
      case "checkbox":
        values[field.name] = form.has(field.name);
        break;
      // Ticked weekdays arrive as several values under one name.
      case "weekdays":
        values[field.name] = form
          .getAll(field.name)
          .filter((v): v is string => typeof v === "string");
        break;
      // Each weekday has its own box, named e.g. day_rules.SAT. Empty boxes are skipped.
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
