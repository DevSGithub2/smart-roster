// [FRONTEND · server component]
// What: The tables for employees, brands, processes and pods: their columns and form defaults.
// Why:  R1, A1–A5: the 'who' and 'what' of the roster, all manageable from the UI.

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { humanize } from "@/lib/labels";
import type { Tables } from "@/server/db/database.types";
import { loadDirectory } from "@/server/services/adminData";
import { AdminSection } from "../AdminSection";
import { Muted } from "../AdminPage";

// Employees, brands, processes and pods: the "who" and "what" of the roster (R1, A1–A5). Each
// table has filter dropdowns above it (`filters`): what each row is filtered by, and its name.

// Small badge used in several tables.
const ActiveBadge = ({ active }: { active: boolean }): React.ReactElement =>
  active ? <Badge variant="secondary">Active</Badge> : <Badge variant="outline">Inactive</Badge>;

// Server component: loads the lookups, then describes the employees table. newValues = defaults for
// a new employee; columns = what each table column shows.
export async function EmployeesSection(): Promise<React.ReactElement> {
  const dir = await loadDirectory();
  return (
    <AdminSection<Tables<"employees">>
      entity="employees"
      noun="employee"
      title={`Employees (${dir.employees.filter((e) => e.active).length} active)`}
      description="Weekly-off count and daily capacity are hard rules; preferred off days are a preference."
      rows={dir.employees}
      rowLabel={(e) => e.name}
      options={{ pod_id: dir.options.pod }}
      filters={[
        { name: "pod", all: "All pods", of: (e) => e.pod_id, label: dir.podName },
        { name: "role", all: "All roles", of: (e) => e.role, label: humanize },
      ]}
      newValues={{
        role: "agent",
        weekly_off_count: 1,
        max_brand_processes_per_day: 4,
        active: true,
        preferred_off_days: ["SUN"],
      }}
      columns={[
        {
          header: "Name",
          cell: (e) => (
            <Link href={`/roster/employees/${e.id}`} className="font-medium hover:underline">
              {e.name}
            </Link>
          ),
        },
        { header: "Pod", cell: (e) => dir.podName(e.pod_id) },
        { header: "Role", cell: (e) => humanize(e.role) },
        { header: "Offs / week", cell: (e) => e.weekly_off_count },
        {
          header: "Prefers off",
          cell: (e) => e.preferred_off_days.join(", ") || <Muted>none</Muted>,
        },
        { header: "Max per day", cell: (e) => e.max_brand_processes_per_day },
        { header: "Status", cell: (e) => <ActiveBadge active={e.active} /> },
      ]}
    />
  );
}

// Brands table, with the processes each brand runs.
export async function BrandsSection(): Promise<React.ReactElement> {
  const dir = await loadDirectory();
  const processesOf = (brandId: string): string =>
    dir.brandProcesses
      .filter((bp) => bp.brand_id === brandId)
      .map((bp) => dir.processCode(bp.process_id))
      .sort()
      .join(", ");
  return (
    <AdminSection<Tables<"brands">>
      entity="brands"
      noun="brand"
      title={`Brands (${dir.brands.length})`}
      description="Add the processes a brand runs, their calendars and who covers them on the Coverage rules page."
      rows={dir.brands}
      rowLabel={(b) => b.name}
      options={{ pod_id: dir.options.pod }}
      filters={[{ name: "pod", all: "All pods", of: (b) => b.pod_id, label: dir.podName }]}
      newValues={{ active: true }}
      columns={[
        {
          header: "Name",
          cell: (b) => (
            <Link href={`/roster/brands/${b.id}`} className="font-medium hover:underline">
              {b.name}
            </Link>
          ),
        },
        { header: "Pod", cell: (b) => dir.podName(b.pod_id) },
        { header: "Processes", cell: (b) => processesOf(b.id) || <Muted>none yet</Muted> },
        { header: "Status", cell: (b) => <ActiveBadge active={b.active} /> },
      ]}
    />
  );
}

// The process catalogue, with how many brands run each process.
export async function ProcessesSection(): Promise<React.ReactElement> {
  const dir = await loadDirectory();
  const brandsRunning = (processId: string): string[] =>
    dir.brandProcesses.filter((bp) => bp.process_id === processId).map((bp) => bp.brand_id);
  return (
    <AdminSection<Tables<"processes">>
      entity="processes"
      noun="process"
      title="Process catalogue"
      description="CS, ACC, RET, NDR and any brand-specific process. A brand turns one on in Coverage rules."
      rows={dir.processes}
      rowLabel={(p) => p.code}
      // Pick a brand to see only the processes it runs.
      filters={[
        { name: "brand", all: "All brands", of: (p) => brandsRunning(p.id), label: dir.brandName },
      ]}
      columns={[
        {
          header: "Code",
          cell: (p) => (
            <Link href={`/roster/processes/${p.code}`} className="font-medium hover:underline">
              {p.code}
            </Link>
          ),
        },
        { header: "Name", cell: (p) => p.name },
        { header: "Brands running it", cell: (p) => brandsRunning(p.id).length },
      ]}
    />
  );
}

// Pods table: the lead, and how many employees and brands each pod has.
export async function PodsSection(): Promise<React.ReactElement> {
  const dir = await loadDirectory();
  const count = (rows: { pod_id: string }[], podId: string): number =>
    rows.filter((r) => r.pod_id === podId).length;
  return (
    <AdminSection<Tables<"pods">>
      entity="pods"
      noun="pod"
      title="Pods"
      description="Each pod is overseen by a pod lead, who is also an employee and a backup for its brands."
      rows={dir.pods}
      rowLabel={(p) => p.name}
      options={{ lead_employee_id: dir.options.employee }}
      // Pick an employee to see which pod they belong to.
      filters={[
        {
          name: "employee",
          all: "All employees",
          of: (p) => dir.employees.filter((e) => e.pod_id === p.id).map((e) => e.id),
          label: dir.employeeName,
        },
      ]}
      columns={[
        {
          header: "Pod",
          cell: (p) => (
            <Link href={`/roster/pods/${p.id}`} className="font-medium hover:underline">
              {p.name}
            </Link>
          ),
        },
        { header: "Pod lead", cell: (p) => dir.employeeName(p.lead_employee_id) },
        { header: "Employees", cell: (p) => count(dir.employees, p.id) },
        { header: "Brands", cell: (p) => count(dir.brands, p.id) },
      ]}
    />
  );
}
