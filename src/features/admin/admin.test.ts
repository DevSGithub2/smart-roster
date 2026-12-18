// [TEST · unit (Vitest)]
// What: Tests that management forms are read correctly and that the Zod schemas accept good input
//       and reject bad input.
// Why:  Bad data must never reach the database.

import { describe, expect, it } from "vitest";
import { ENTITY_FIELDS, readForm, SETTINGS_FIELDS } from "./fields";
import { companySettingsSchema, ENTITY_SCHEMAS } from "./schemas";

// Helper: build a FormData object, the same thing a browser sends when a form is submitted.
const form = (entries: [string, string][]): FormData => {
  const data = new FormData();
  for (const [k, v] of entries) data.append(k, v);
  return data;
};
const POD = "00000000-0000-4000-8001-000000000001";
const BRAND = "00000000-0000-4000-8003-000000000001";
const PROCESS = "00000000-0000-4000-8004-000000000001";

// How to read a test: describe() groups related tests, it() is one test named after the rule it
// proves, and expect(actual).toEqual(expected) fails the test if the two differ.
describe("management forms", () => {
  it("reads checkboxes, weekday lists, numbers and day rules from FormData", () => {
    const values = readForm(
      ENTITY_FIELDS.brand_processes,
      form([
        ["brand_id", BRAND],
        ["process_id", PROCESS],
        ["calendar_rule", "CUSTOM"],
        ["custom_days", "MON"],
        ["custom_days", "WED"],
        ["min_staff", "1"],
        ["day_rules.SAT", "2"],
        ["day_rules.SUN", ""],
        ["shift", "day"],
        ["active", "on"],
      ]),
    );
    expect(values).toMatchObject({
      custom_days: ["MON", "WED"],
      custom_holidays_off: false,
      min_staff: 1,
      day_rules: { SAT: 2 },
      active: true,
    });
    expect(ENTITY_SCHEMAS.brand_processes.parse(values)).toMatchObject({
      shift: "DAY",
      custom_days: ["MON", "WED"],
    });
  });

  it("B1–B3: non-custom calendars drop custom days; custom needs at least one day", () => {
    const base = {
      brand_id: BRAND,
      process_id: PROCESS,
      custom_holidays_off: true,
      min_staff: 1,
      day_rules: {},
      shift: "DAY",
      active: true,
    };
    expect(
      ENTITY_SCHEMAS.brand_processes.parse({
        ...base,
        calendar_rule: "ALL_DAYS",
        custom_days: ["MON"],
      }).custom_days,
    ).toBeNull();
    const custom = ENTITY_SCHEMAS.brand_processes.safeParse({
      ...base,
      calendar_rule: "CUSTOM",
      custom_days: [],
    });
    expect(custom.success).toBe(false);
    expect(custom.error?.issues[0].message).toContain("custom calendar needs");
  });

  it("rejects a leave that ends before it starts, with a message for the manager", () => {
    const result = ENTITY_SCHEMAS.leaves.safeParse({
      employee_id: POD,
      start_date: "2027-01-20",
      end_date: "2027-01-19",
      type: "planned",
      status: "approved",
      reason: null,
    });
    expect(result.error?.issues[0].message).toBe("The leave ends before it starts.");
  });

  it("upper-cases process codes and refuses odd ones", () => {
    expect(ENTITY_SCHEMAS.processes.parse({ code: "cod", name: "Cash on delivery" }).code).toBe(
      "COD",
    );
    expect(ENTITY_SCHEMAS.processes.safeParse({ code: "c d", name: "x" }).success).toBe(false);
  });

  it("records unavailable days as not available", () => {
    const values = readForm(
      ENTITY_FIELDS.availability,
      form([
        ["employee_id", POD],
        ["date", "2027-01-05"],
        ["note", " Training "],
      ]),
    );
    expect(ENTITY_SCHEMAS.availability.parse(values)).toEqual({
      employee_id: POD,
      date: "2027-01-05",
      note: "Training",
      available: false,
    });
  });

  it("refuses a comp-off used before it was earned", () => {
    const result = ENTITY_SCHEMAS.comp_offs.safeParse({
      employee_id: POD,
      earned_on: "2027-01-26",
      reason: null,
      used_on: "2027-01-20",
    });
    expect(result.success).toBe(false);
  });
});

describe("company settings form", () => {
  const read = (days: string) =>
    companySettingsSchema.safeParse(
      readForm(SETTINGS_FIELDS, form([["max_consecutive_work_days", days]])),
    );

  it("accepts a whole number of days from 2 to 14", () => {
    expect(read("6").data).toEqual({ max_consecutive_work_days: 6 });
    expect(read("2").success).toBe(true);
    expect(read("14").success).toBe(true);
  });

  it("refuses a limit that is too small, too large, fractional or missing, with a message", () => {
    expect(read("1").error?.issues[0].message).toBe("At least 2 days.");
    expect(read("15").error?.issues[0].message).toBe("At most 14 days.");
    expect(read("5.5").error?.issues[0].message).toBe("Enter a whole number of days.");
    expect(read("").error?.issues[0].message).toBe("Enter a number of days.");
  });
});
