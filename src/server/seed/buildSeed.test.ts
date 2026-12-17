// [TEST · unit (Vitest)]
// What: Checks the demo data matches the brief: 30+ employees, the 80/20 single vs shared brand
//       split, calendar mix, F1 and F2 demo leaves.
// Why:  If someone edits demoData.ts and breaks a required pattern, the tests fail instead of the
//       demo silently getting weaker.

import { describe, expect, it } from "vitest";
import { buildSeed } from "./buildSeed";

// These tests pin the sample dataset to the brief (PDF §3A, §4; CLAUDE.md §13), so an edit to
// demoData.ts that breaks a required pattern fails CI instead of silently weakening the demo.

const seed = buildSeed();

const nameOf = (id: string): string => seed.employees.find((e) => e.id === id)?.name ?? id;
const primaryEmployeesByBrand = new Map<string, Set<string>>();
for (const a of seed.assignments.filter((x) => x.kind === "primary")) {
  const bp = seed.brand_processes.find((b) => b.id === a.brand_process_id)!;
  const set = primaryEmployeesByBrand.get(bp.brand_id) ?? new Set<string>();
  set.add(a.employee_id);
  primaryEmployeesByBrand.set(bp.brand_id, set);
}
const staffCount = (brandName: string): number => {
  const brand = seed.brands.find((b) => b.name === brandName)!;
  return primaryEmployeesByBrand.get(brand.id!)!.size;
};

// How to read a test: describe() groups related tests, it() is one test named after the rule it
// proves, and expect(actual).toEqual(expected) fails the test if the two differ. Each test names
// the brief's requirement it protects.
describe("demo dataset", () => {
  it("has at least 30 employees across 4 pods, each led by a pod lead from that pod (A1, A3, S1)", () => {
    expect(seed.employees.length).toBeGreaterThanOrEqual(30);
    expect(seed.pods).toHaveLength(4);
    for (const { pod_id, employee_id } of seed.pod_leads) {
      const lead = seed.employees.find((e) => e.id === employee_id)!;
      expect(lead.role).toBe("pod_lead");
      expect(lead.pod_id).toBe(pod_id);
    }
  });

  it("has ~80% single-resource brands and 2–3 people on the rest (S2)", () => {
    const sizes = seed.brands.map((b) => primaryEmployeesByBrand.get(b.id!)?.size ?? 0);
    expect(sizes.every((n) => n >= 1)).toBe(true);
    const single = sizes.filter((n) => n === 1).length;
    expect(single / seed.brands.length).toBe(0.8);
    expect(sizes.filter((n) => n > 1).every((n) => n === 2 || n === 3)).toBe(true);
  });

  it("covers separate-process and shared-process multi-employee brands (S2, A2)", () => {
    expect(staffCount("Kora Activewear")).toBe(3); // separate CS / ACC / NDR
    expect(staffCount("Tidal Home")).toBe(3); // two share CS
    const tidalCs = seed.brand_processes.find(
      (bp) =>
        bp.brand_id === seed.brands.find((b) => b.name === "Tidal Home")!.id &&
        bp.process_id === seed.processes.find((p) => p.code === "CS")!.id,
    )!;
    const sharing = seed.assignments.filter(
      (a) => a.brand_process_id === tidalCs.id && a.kind === "primary",
    );
    expect(sharing).toHaveLength(2);
  });

  it("has employees who cover more than one brand (A4)", () => {
    const brandsPerEmployee = new Map<string, number>();
    for (const set of primaryEmployeesByBrand.values()) {
      for (const id of set) brandsPerEmployee.set(id, (brandsPerEmployee.get(id) ?? 0) + 1);
    }
    const multi = [...brandsPerEmployee].filter(([, n]) => n > 1).map(([id]) => nameOf(id));
    expect(multi.sort()).toEqual(["Nikhil Verma", "Sneha Iyer"]);
  });

  it("uses every calendar rule, plus weekday and date overrides (B1–B5)", () => {
    const rules = new Set(seed.brand_processes.map((bp) => bp.calendar_rule));
    expect(rules).toEqual(
      new Set(["ALL_DAYS", "HOLIDAYS_OFF", "SUNDAYS_AND_HOLIDAYS_OFF", "CUSTOM"]),
    );
    expect(seed.brand_processes.some((bp) => JSON.stringify(bp.day_rules) !== "{}")).toBe(true);
    expect(seed.coverage_overrides.length).toBeGreaterThan(0);
  });

  it("has 3+ public holidays in the demo month, January 2027 (T5)", () => {
    expect(seed.holidays.filter((h) => h.date.startsWith("2027-01")).length).toBeGreaterThanOrEqual(
      3,
    );
  });

  it("includes the F1 scenario: leave for the sole employee of a 365-day brand", () => {
    const lumen = seed.brands.find((b) => b.name === "Lumen Skincare")!;
    const bps = seed.brand_processes.filter((bp) => bp.brand_id === lumen.id);
    expect(bps.every((bp) => bp.calendar_rule === "ALL_DAYS")).toBe(true);
    expect(staffCount("Lumen Skincare")).toBe(1);
    const [soleId] = primaryEmployeesByBrand.get(lumen.id!)!;
    expect(seed.leaves.some((l) => l.employee_id === soleId && l.status === "approved")).toBe(true);
  });

  it("includes the F2 scenario: leave for one of a 3-person brand's employees", () => {
    const kora = seed.brands.find((b) => b.name === "Kora Activewear")!;
    const team = primaryEmployeesByBrand.get(kora.id!)!;
    expect(seed.leaves.some((l) => team.has(l.employee_id) && l.status === "approved")).toBe(true);
  });

  it("includes pending and rejected leaves the engine must ignore (L1)", () => {
    const statuses = new Set(seed.leaves.map((l) => l.status));
    expect(statuses).toEqual(new Set(["approved", "pending", "rejected"]));
  });

  it("has unique ids and is deterministic", () => {
    const all = Object.values(seed)
      .flat()
      .map((row) => ("id" in row ? row.id : undefined))
      .filter(Boolean);
    expect(new Set(all).size).toBe(all.length);
    expect(buildSeed()).toEqual(seed);
  });

  it("produces valid UUIDs", () => {
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    expect(seed.employees.every((e) => uuid.test(e.id!))).toBe(true);
    expect(seed.brand_processes.every((bp) => uuid.test(bp.id!))).toBe(true);
  });
});
