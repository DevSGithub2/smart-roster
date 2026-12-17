// [FRONTEND · server component]
// What: Loads the roster for the month and scope (company, pod, brand, process or employee) and
//       draws the grid, legend, CSV button and conflict panel.
// Why:  The shared body of every roster view (E1–E6).

import { CalendarDays, Download } from "lucide-react";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/layout/EmptyState";
import { Button } from "@/components/ui/button";
import { formatMonth, parseMonth } from "@/lib/month";
import { buildRosterView } from "@/lib/roster/buildRosterView";
import type { RosterMonthData, RosterScope } from "@/lib/roster/types";
import { loadRosterMonth } from "@/server/services/rosterViewService";
import { EmployeeSummaryCard } from "./EmployeeSummaryCard";
import type { EditOptions } from "./GridEditor";
import { Legend } from "./Legend";
import { RosterGrid } from "./RosterGrid";
import { RosterViewPicker, type PickerOptions } from "./RosterViewPicker";

type Props = {
  scope: Promise<RosterScope>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Shared body of all five roster views; the route only decides the scope. */
export async function RosterViewContent({
  scope: scopePromise,
  searchParams,
}: Props): Promise<React.ReactElement> {
  const [scope, params] = await Promise.all([scopePromise, searchParams]);
  const month = parseMonth(params.month);
  const loaded = await loadRosterMonth(month);
  const picker = (
    <RosterViewPicker scope={scope} options={pickerOptions(loaded.data)} month={month} />
  );

  if (!loaded.exists) {
    return (
      <>
        {picker}
        <EmptyState
          icon={CalendarDays}
          title={`No roster for ${formatMonth(month)} yet`}
          description="Press Generate in the header to build a draft, then come back to see it here."
        />
      </>
    );
  }

  const view = buildRosterView(loaded.data, scope);
  if (!view) notFound();

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{view.title}</h2>
          <p className="text-muted-foreground text-sm">{view.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {picker}
          <Button variant="outline" size="sm" asChild>
            <a href={`/api/roster-csv?month=${month}`} download>
              <Download />
              Export CSV
            </a>
          </Button>
        </div>
      </div>
      {view.employeeSummary && <EmployeeSummaryCard summary={view.employeeSummary} />}
      <RosterGrid view={view} editOptions={editOptions(loaded.data)} />
      <Legend />
    </>
  );
}

function pickerOptions(data: Pick<RosterMonthData, "input" | "pods" | "processes">): PickerOptions {
  const brands = new Map<string, string>();
  for (const bp of data.input.brandProcesses) if (bp.active) brands.set(bp.brandId, bp.brandName);
  const byName = (a: { name: string }, b: { name: string }): number => a.name.localeCompare(b.name);
  return {
    pod: data.pods.map((p) => ({ id: p.id, name: p.name })),
    brand: [...brands].map(([id, name]) => ({ id, name })).sort(byName),
    process: data.processes.map((p) => ({ id: p.code, name: `${p.code} · ${p.name}` })),
    employee: data.input.employees
      .filter((e) => e.active)
      .map((e) => ({ id: e.id, name: e.name }))
      .sort(byName),
  };
}

function editOptions(data: RosterMonthData): EditOptions {
  const assigned: Record<string, string[]> = {};
  for (const a of data.input.assignments) (assigned[a.employeeId] ??= []).push(a.brandProcessId);
  return {
    month: data.month,
    brandProcesses: data.input.brandProcesses
      .filter((bp) => bp.active)
      .map((bp) => ({ id: bp.id, label: `${bp.brandName} · ${bp.processCode}` }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    assigned,
  };
}
