// [SHARED HELPER · pure view builder]
// Decides who and what a roster view shows: its rows (employees, grouped) and its coverage rows.

import { humanize } from "@/lib/labels";
import type { BrandProcess, Employee } from "@/lib/scheduler/types";
import { rosterHref } from "./links";
import type { RosterMonthData, RosterScope } from "./types";

export type ResolvedScope = {
  title: string;
  description: string;
  groups: { id: string; title: string; href: string | null; employees: Employee[] }[];
  brandProcesses: BrandProcess[];
};

const byName = (a: { name: string }, b: { name: string }): number =>
  a.name.localeCompare(b.name) || 0;

const plural = (n: number, word: string, many = `${word}s`): string =>
  `${n} ${n === 1 ? word : many}`;

/** Null when the id doesn't exist (the page shows "not found"). */
export function resolveScope(data: RosterMonthData, scope: RosterScope): ResolvedScope | null {
  const { input, pods, month } = data;
  // Active people sorted by name, and active brand-processes.
  const employees = input.employees.filter((e) => e.active).sort(byName);
  const bps = input.brandProcesses.filter((bp) => bp.active);
  const podHref = (id: string): string => rosterHref({ kind: "pod", id }, month);

  /** Employees assigned to any of these brand-processes, split into primary and backup groups. */
  const assignedGroups = (scoped: BrandProcess[]): ResolvedScope["groups"] => {
    const ids = new Set(scoped.map((bp) => bp.id));
    const kindOf = new Map<string, "primary" | "backup">();
    for (const a of input.assignments) {
      if (!ids.has(a.brandProcessId)) continue;
      if (a.kind === "primary" || !kindOf.has(a.employeeId)) kindOf.set(a.employeeId, a.kind);
    }
    const of = (kind: "primary" | "backup"): Employee[] =>
      employees.filter((e) => kindOf.get(e.id) === kind);
    return [
      { id: "primary", title: "Assigned (primary)", href: null, employees: of("primary") },
      { id: "backup", title: "Backups", href: null, employees: of("backup") },
    ].filter((g) => g.employees.length > 0);
  };

  // Each view decides its title, its description, its groups of rows, and which brand-processes get
  // coverage rows.
  switch (scope.kind) {
    case "company":
      return {
        title: "Company roster",
        description: `${plural(employees.length, "employee")} across ${plural(pods.length, "pod")} · ${plural(bps.length, "brand-process", "brand-processes")} to cover`,
        groups: pods.map((pod) => ({
          id: pod.id,
          title: pod.name,
          href: podHref(pod.id),
          employees: employees.filter((e) => e.podId === pod.id),
        })),
        brandProcesses: bps,
      };
    case "pod": {
      const pod = pods.find((p) => p.id === scope.id);
      if (!pod) return null;
      const lead = employees.find((e) => e.id === pod.leadEmployeeId);
      const members = employees.filter((e) => e.podId === pod.id);
      return {
        title: pod.name,
        description: `Pod lead: ${lead?.name ?? "not set"} · ${plural(members.length, "employee")}`,
        groups: [{ id: pod.id, title: "Team", href: null, employees: members }],
        brandProcesses: bps.filter((bp) => bp.podId === pod.id),
      };
    }
    case "brand": {
      const scoped = bps.filter((bp) => bp.brandId === scope.id);
      if (scoped.length === 0) return null;
      const groups = assignedGroups(scoped);
      const primaries = groups.find((g) => g.id === "primary")?.employees.length ?? 0;
      const kind =
        primaries === 1 ? "Single-resource brand" : `Multi-employee brand (${primaries})`;
      return {
        title: scoped[0].brandName,
        description: `${kind} · ${scoped.map((bp) => bp.processCode).join(", ")}`,
        groups,
        brandProcesses: scoped,
      };
    }
    case "process": {
      const scoped = bps.filter((bp) => bp.processCode === scope.id);
      const process = data.processes.find((p) => p.code === scope.id);
      if (!process) return null;
      return {
        title: `${process.name} (${process.code})`,
        description: `Run by ${plural(scoped.length, "brand")}`,
        groups: assignedGroups(scoped),
        brandProcesses: scoped,
      };
    }
    case "employee": {
      const person = employees.find((e) => e.id === scope.id);
      if (!person) return null;
      const mine = new Set(
        input.assignments.filter((a) => a.employeeId === person.id).map((a) => a.brandProcessId),
      );
      const pod = pods.find((p) => p.id === person.podId);
      return {
        title: person.name,
        description: `${humanize(person.role)} · ${pod?.name ?? "no pod"} · up to ${person.maxBrandProcessesPerDay} brand-processes a day`,
        groups: [
          {
            id: person.id,
            title: "Schedule",
            href: pod ? podHref(pod.id) : null,
            employees: [person],
          },
        ],
        brandProcesses: bps.filter((bp) => mine.has(bp.id)),
      };
    }
  }
}
