// [FRONTEND · server component]
// What: The tables for brand-process rules (calendar, min staff, day rules) and assignments
//       (primary / backup).
// Why:  R2, B1–B5, A2, A4: when cover is needed and who provides it.

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import type { FilterSpec } from "@/lib/tableFilter";
import type { Tables } from "@/server/db/database.types";
import { listRows } from "@/server/db/admin";
import { loadDirectory } from "@/server/services/adminData";
import { AdminSection } from "../AdminSection";
import { Muted } from "../AdminPage";
import { CompanyRulesCard } from "./CompanyRulesCard";

// When coverage is needed (operating calendar + minimum staff) and who provides it (assignments).
// This is the brand/process side of B7; the employee side lives on Employees and Leaves.

// Readable names for the calendar rules.
const CALENDAR: Record<Tables<"brand_processes">["calendar_rule"], string> = {
  ALL_DAYS: "365 days",
  HOLIDAYS_OFF: "Daily, holidays off",
  SUNDAYS_AND_HOLIDAYS_OFF: "Sundays + holidays off",
  CUSTOM: "Custom",
};

export async function RuleSections(): Promise<React.ReactElement> {
  // Load the lookups, the assignments and the date overrides together.
  const [dir, assignments, overrides] = await Promise.all([
    loadDirectory(),
    listRows("assignments", "brand_process_id"),
    listRows("coverage_overrides", "date"),
  ]);
  const byLabel = <T extends { brand_process_id: string }>(rows: T[]): T[] =>
    [...rows].sort((a, b) =>
      dir.bpLabel(a.brand_process_id).localeCompare(dir.bpLabel(b.brand_process_id)),
    );
  const bps = [...dir.brandProcesses].sort((a, b) =>
    dir.bpLabel(a.id).localeCompare(dir.bpLabel(b.id)),
  );
  // Names of the primaries or backups of one brand-process, for the table.
  const people = (bpId: string, kind: "primary" | "backup"): string =>
    assignments
      .filter((a) => a.brand_process_id === bpId && a.kind === kind)
      .map((a) => dir.employeeName(a.employee_id))
      .join(", ");
  // The filter dropdown every table here has: pick a brand to see only its rows.
  const brandOf = (bpId: string): string | null =>
    dir.brandProcesses.find((bp) => bp.id === bpId)?.brand_id ?? null;
  const byBrand = <T extends { brand_process_id: string }>(): FilterSpec<T> => ({
    name: "brand",
    all: "All brands",
    of: (row) => brandOf(row.brand_process_id),
    label: dir.brandName,
  });

  return (
    <>
      {/* The company-wide rule first: it applies to every brand-process below. */}
      <CompanyRulesCard />
      {/* Table 1: one row per brand-process: its calendar, minimum staff (with weekday rules) and
          who covers it. */}
      <AdminSection<Tables<"brand_processes">>
        entity="brand_processes"
        noun="brand-process rule"
        title={`Operating calendar and minimum staff (${bps.length})`}
        description="One row per process a brand runs (B1–B5). Processes of the same brand can have different calendars and staffing."
        rows={bps}
        rowLabel={(bp) => dir.bpLabel(bp.id)}
        options={{ brand_id: dir.options.brand, process_id: dir.options.process }}
        // By brand, or by calendar rule (e.g. every 365-day process, for B1).
        filters={[
          { name: "brand", all: "All brands", of: (bp) => bp.brand_id, label: dir.brandName },
          {
            name: "calendar",
            all: "All calendars",
            of: (bp) => bp.calendar_rule,
            label: (rule) => CALENDAR[rule as keyof typeof CALENDAR],
          },
        ]}
        newValues={{
          calendar_rule: "HOLIDAYS_OFF",
          min_staff: 1,
          shift: "DAY",
          active: true,
          custom_holidays_off: true,
        }}
        columns={[
          {
            header: "Brand · process",
            cell: (bp) => (
              <Link href={`/roster/brands/${bp.brand_id}`} className="font-medium hover:underline">
                {dir.bpLabel(bp.id)}
              </Link>
            ),
          },
          {
            header: "Calendar",
            cell: (bp) =>
              bp.calendar_rule === "CUSTOM"
                ? `Custom: ${(bp.custom_days ?? []).join(", ")}${bp.custom_holidays_off ? ", holidays off" : ""}`
                : CALENDAR[bp.calendar_rule],
          },
          {
            header: "Min staff",
            cell: (bp) => {
              const rules = Object.entries(bp.day_rules as Record<string, number>);
              return (
                <>
                  {bp.min_staff}
                  {rules.length > 0 && (
                    <Muted> ({rules.map(([d, n]) => `${d} ${n}`).join(", ")})</Muted>
                  )}
                </>
              );
            },
          },
          {
            header: "Primary",
            cell: (bp) =>
              people(bp.id, "primary") || (
                <span className="text-red-700 dark:text-red-300">nobody</span>
              ),
          },
          { header: "Backups", cell: (bp) => people(bp.id, "backup") || <Muted>none</Muted> },
          {
            header: "Status",
            cell: (bp) =>
              bp.active ? (
                <Badge variant="secondary">Active</Badge>
              ) : (
                <Badge variant="outline">Paused</Badge>
              ),
          },
        ]}
      />
      {/* Table 2: assignments, i.e. who covers which brand-process, as primary or backup. */}
      <AdminSection<Tables<"assignments">>
        entity="assignments"
        noun="assignment"
        title={`Assignments (${assignments.length})`}
        description="Who does the work (primary) and who is pre-approved to cover (backup). One person can hold many (A4)."
        rows={byLabel(assignments)}
        rowLabel={(a) => `${dir.employeeName(a.employee_id)} on ${dir.bpLabel(a.brand_process_id)}`}
        options={{ employee_id: dir.options.employee, brand_process_id: dir.options.brandProcess }}
        // Who covers a brand, or everything one employee covers (A4).
        filters={[
          byBrand(),
          {
            name: "employee",
            all: "All employees",
            of: (a) => a.employee_id,
            label: dir.employeeName,
          },
        ]}
        newValues={{ kind: "primary" }}
        columns={[
          { header: "Brand · process", cell: (a) => dir.bpLabel(a.brand_process_id) },
          {
            header: "Employee",
            cell: (a) => (
              <Link href={`/roster/employees/${a.employee_id}`} className="hover:underline">
                {dir.employeeName(a.employee_id)}
              </Link>
            ),
          },
          {
            header: "Kind",
            cell: (a) =>
              a.kind === "primary" ? (
                <Badge variant="secondary">Primary</Badge>
              ) : (
                <Badge variant="outline">Backup</Badge>
              ),
          },
        ]}
      />
      {/* Table 3: minimum staff on specific dates (B5). */}
      <AdminSection<Tables<"coverage_overrides">>
        entity="coverage_overrides"
        noun="date override"
        title="Minimum staff on specific dates"
        description="Wins over every other rule for that date, e.g. a sale day needing 2 people. 0 closes the day (B5)."
        rows={byLabel(overrides)}
        rowLabel={(o) => `${dir.bpLabel(o.brand_process_id)} on ${o.date}`}
        options={{ brand_process_id: dir.options.brandProcess }}
        filters={[byBrand()]}
        newValues={{ min_staff: 2 }}
        columns={[
          { header: "Brand · process", cell: (o) => dir.bpLabel(o.brand_process_id) },
          { header: "Date", cell: (o) => o.date },
          { header: "Min staff", cell: (o) => o.min_staff },
          { header: "Note", cell: (o) => o.note ?? <Muted>—</Muted> },
        ]}
      />
    </>
  );
}
