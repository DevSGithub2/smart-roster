// [DEMO DATA]
// What: Turns demoData.ts into database rows with fixed ids.
// Why:  Fixed ids mean a reset always gives the same data, so links and tests stay valid.

import type { TablesInsert } from "@/server/db/database.types";
import {
  BRANDS,
  COMP_OFFS,
  COVERAGE_OVERRIDES,
  EMPLOYEES,
  HOLIDAYS,
  LEAVES,
  PODS,
  PROCESSES,
  UNAVAILABLE_DAYS,
} from "./demoData";

/** Rows for every table, in insert order. Matches what the reset_demo_data() SQL function expects. */
export type SeedPayload = {
  pods: TablesInsert<"pods">[];
  employees: TablesInsert<"employees">[];
  brands: TablesInsert<"brands">[];
  processes: TablesInsert<"processes">[];
  brand_processes: TablesInsert<"brand_processes">[];
  assignments: TablesInsert<"assignments">[];
  holidays: TablesInsert<"holidays">[];
  coverage_overrides: TablesInsert<"coverage_overrides">[];
  leaves: TablesInsert<"leaves">[];
  comp_offs: TablesInsert<"comp_offs">[];
  availability: TablesInsert<"availability">[];
  /** Applied after employees exist, because pods and employees reference each other. */
  pod_leads: { pod_id: string; employee_id: string }[];
};

// Fixed, readable UUIDs (e.g. employee #3 = 00000000-0000-4000-8002-000000000003), so a reset
// always produces the same ids: links and bookmarks survive, and tests can rely on them.
const TABLE_PREFIX = {
  pods: 1,
  employees: 2,
  brands: 3,
  processes: 4,
  brand_processes: 5,
  assignments: 6,
  holidays: 7,
  coverage_overrides: 8,
  leaves: 9,
  comp_offs: 10,
  availability: 11,
} as const;

// Build a valid UUID from the table number and the row number, e.g. table 2, row 3 ->
// 00000000-0000-4000-8002-000000000003.
function seedId(table: keyof typeof TABLE_PREFIX, n: number): string {
  const prefix = TABLE_PREFIX[table].toString(16).padStart(3, "0");
  return `00000000-0000-4000-8${prefix}-${n.toString(16).padStart(12, "0")}`;
}

/** Maps readable keys ("priya", "CS") to ids, and fails loudly on a typo in demoData.ts. */
function lookup(
  table: keyof typeof TABLE_PREFIX,
  keys: readonly string[],
): (key: string) => string {
  const ids = new Map(keys.map((key, i) => [key, seedId(table, i + 1)]));
  return (key) => {
    const id = ids.get(key);
    if (!id) throw new Error(`demoData: unknown ${table} key "${key}"`);
    return id;
  };
}

export function buildSeed(): SeedPayload {
  const podId = lookup(
    "pods",
    PODS.map((p) => p.key),
  );
  const employeeId = lookup(
    "employees",
    EMPLOYEES.map((e) => e.key),
  );
  const brandId = lookup(
    "brands",
    BRANDS.map((b) => b.name),
  );
  const processId = lookup(
    "processes",
    PROCESSES.map((p) => p.code),
  );
  const leaveId = lookup(
    "leaves",
    LEAVES.map((l) => l.key),
  );

  const brandProcesses: SeedPayload["brand_processes"] = [];
  const assignments: SeedPayload["assignments"] = [];
  const bpIdByBrandCode = new Map<string, string>();

  // Brand-processes and assignments are built together: each process line in demoData becomes one
  // brand_processes row, and each person on it becomes an assignments row.
  for (const brand of BRANDS) {
    for (const bp of brand.processes) {
      const id = seedId("brand_processes", brandProcesses.length + 1);
      bpIdByBrandCode.set(`${brand.name}|${bp.code}`, id);
      brandProcesses.push({
        id,
        brand_id: brandId(brand.name),
        process_id: processId(bp.code),
        calendar_rule: bp.rule,
        custom_days: bp.customDays ?? null,
        min_staff: bp.minStaff ?? 1,
        day_rules: bp.dayRules ?? {},
      });
      const people = [
        ...bp.primary.map((key) => ({ key, kind: "primary" as const })),
        ...(bp.backup ?? []).map((key) => ({ key, kind: "backup" as const })),
      ];
      for (const { key, kind } of people) {
        assignments.push({
          id: seedId("assignments", assignments.length + 1),
          employee_id: employeeId(key),
          brand_process_id: id,
          kind,
        });
      }
    }
  }

  // Find a brand-process id by brand name and process code (used by the date overrides).
  const bpId = (brand: string, code: string): string => {
    const id = bpIdByBrandCode.get(`${brand}|${code}`);
    if (!id) throw new Error(`demoData: brand "${brand}" has no process ${code}`);
    return id;
  };

  return {
    // The final payload: one array of rows per table, in the shape reset_demo_data() expects.
    pods: PODS.map((p) => ({ id: podId(p.key), name: p.name })),
    employees: EMPLOYEES.map((e) => ({
      id: employeeId(e.key),
      name: e.name,
      email: `${e.key}@example.com`,
      pod_id: podId(e.pod),
      role: e.role,
      weekly_off_count: 1,
      preferred_off_days: e.prefers,
      max_brand_processes_per_day: e.capacity ?? 4,
    })),
    brands: BRANDS.map((b) => ({ id: brandId(b.name), name: b.name, pod_id: podId(b.pod) })),
    processes: PROCESSES.map((p) => ({ id: processId(p.code), code: p.code, name: p.name })),
    brand_processes: brandProcesses,
    assignments,
    holidays: HOLIDAYS.map((h, i) => ({
      id: seedId("holidays", i + 1),
      date: h.date,
      name: h.name,
    })),
    coverage_overrides: COVERAGE_OVERRIDES.map((o, i) => ({
      id: seedId("coverage_overrides", i + 1),
      brand_process_id: bpId(o.brand, o.code),
      date: o.date,
      min_staff: o.minStaff,
      note: o.note,
    })),
    leaves: LEAVES.map((l) => ({
      id: leaveId(l.key),
      employee_id: employeeId(l.employee),
      start_date: l.start,
      end_date: l.end,
      type: l.type,
      status: l.status,
      reason: l.reason,
    })),
    comp_offs: COMP_OFFS.map((c, i) => ({
      id: seedId("comp_offs", i + 1),
      employee_id: employeeId(c.employee),
      earned_on: c.earnedOn,
      reason: c.reason,
      used_on: c.usedOn ?? null,
      leave_id: c.leave ? leaveId(c.leave) : null,
    })),
    availability: UNAVAILABLE_DAYS.map((a, i) => ({
      id: seedId("availability", i + 1),
      employee_id: employeeId(a.employee),
      date: a.date,
      available: false,
      note: a.note,
    })),
    pod_leads: PODS.map((p) => ({ pod_id: podId(p.key), employee_id: employeeId(p.lead) })),
  };
}
