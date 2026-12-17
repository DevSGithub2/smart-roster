// [BACKEND · service]
// What: Loads the lookups every management page needs (pods, employees, brands, processes,
//       brand-processes) in parallel.
// Why:  Dropdowns in forms show names, not ids.

import "server-only";
import type { FieldOption } from "@/features/admin/fields";
import { listRows } from "@/server/db/admin";
import type { Tables } from "@/server/db/database.types";

export type Directory = {
  pods: Tables<"pods">[];
  employees: Tables<"employees">[];
  brands: Tables<"brands">[];
  processes: Tables<"processes">[];
  brandProcesses: Tables<"brand_processes">[];
  podName: (id: string | null) => string;
  employeeName: (id: string | null) => string;
  brandName: (id: string) => string;
  processCode: (id: string) => string;
  /** "Lumen Skincare · CS" */
  bpLabel: (id: string) => string;
  options: Record<"pod" | "employee" | "brand" | "process" | "brandProcess", FieldOption[]>;
};

/** The lookups every management page needs, in 5 parallel queries. */
export async function loadDirectory(): Promise<Directory> {
  const [pods, employees, brands, processes, brandProcesses] = await Promise.all([
    listRows("pods", "name"),
    listRows("employees", "name"),
    listRows("brands", "name"),
    listRows("processes", "code"),
    listRows("brand_processes", "id"),
  ]);
  // Builds an id -> name function for a table ("—" if not found).
  const name = <T extends { id: string; name: string }>(rows: T[]) => {
    const map = new Map(rows.map((r) => [r.id, r.name]));
    return (id: string | null): string => (id ? (map.get(id) ?? "—") : "—");
  };
  const podName = name(pods);
  const employeeName = name(employees);
  const brandName = name(brands);
  const codes = new Map(processes.map((p) => [p.id, p.code]));
  const processCode = (id: string): string => codes.get(id) ?? "?";
  const bpById = new Map(brandProcesses.map((bp) => [bp.id, bp]));
  const bpLabel = (id: string): string => {
    const bp = bpById.get(id);
    return bp ? `${brandName(bp.brand_id)} · ${processCode(bp.process_id)}` : "—";
  };
  // Turn rows into dropdown options: { value: id, label: name }.
  const toOptions = (rows: { id: string; name: string }[]): FieldOption[] =>
    rows.map((r) => ({ value: r.id, label: r.name }));

  return {
    pods,
    employees,
    brands,
    processes,
    brandProcesses,
    podName,
    employeeName,
    brandName,
    processCode,
    bpLabel,
    // Dropdown choices for the forms. Only active employees can be picked.
    options: {
      pod: toOptions(pods),
      employee: toOptions(employees.filter((e) => e.active)),
      brand: toOptions(brands),
      process: processes.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` })),
      brandProcess: brandProcesses
        .map((bp) => ({ value: bp.id, label: bpLabel(bp.id) }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    },
  };
}
