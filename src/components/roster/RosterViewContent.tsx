// [FRONTEND · server component]
// What: Loads the roster for the month and scope (company, pod, brand, process or employee) and
//       draws the grid, legend and CSV button. A link can ask for one day to be highlighted
//       (?day=2027-01-06) and one person's cell on it opened for editing (&edit=<employee id>).
// Why:  The shared body of every roster view (E1–E6).

import { CalendarDays, Download } from "lucide-react";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/layout/EmptyState";
import { Button } from "@/components/ui/button";
import { formatMonth, parseMonth, type MonthKey } from "@/lib/month";
import { buildRosterView } from "@/lib/roster/buildRosterView";
import type { RosterMonthData, RosterScope } from "@/lib/roster/types";
import { formatDay, isInMonth } from "@/lib/scheduler/dates";
import { loadRosterMonth } from "@/server/services/rosterViewService";
import { EmployeeSummaryCard } from "./EmployeeSummaryCard";
import type { EditOptions, GridFocus } from "./GridEditor";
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
  // Wait for the URL parts, pick the month, and load that month's roster data in one batched load.
  const [scope, params] = await Promise.all([scopePromise, searchParams]);
  const month = parseMonth(params.month);
  const loaded = await loadRosterMonth(month);
  // The view picker shows whether or not a roster exists.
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

  // Build this view's rows and cells. null = the id in the URL doesn't exist, so Next.js shows the
  // 404 page.
  const view = buildRosterView(loaded.data, scope);
  if (!view) notFound();
  const focus = focusFrom(params, month);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{view.title}</h2>
          <p className="text-muted-foreground text-sm">{view.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {picker}
          {/* Default size, so it is the same height and text size as the two dropdowns beside it. */}
          <Button variant="outline" asChild>
            <a href={`/api/roster-csv?month=${month}`} download>
              <Download />
              Export CSV
            </a>
          </Button>
        </div>
      </div>
      {/* Only the employee view has a summary card. Then the key to the colours, right above the
          grid it explains, and the grid (clickable through GridEditor). */}
      {view.employeeSummary && <EmployeeSummaryCard summary={view.employeeSummary} />}
      <Legend />
      {/* Arrived from a "See … on this day" link: say which day is highlighted. */}
      {focus && (
        <p className="text-sm" role="status">
          <span className="rounded bg-amber-200/70 px-1.5 py-0.5 font-medium dark:bg-amber-500/30">
            {formatDay(focus.date)}
          </span>{" "}
          is highlighted in the grid{focus.employeeId ? ", with the cell open for editing" : ""}.
        </p>
      )}
      <RosterGrid view={view} editOptions={editOptions(loaded.data)} focus={focus} />
    </>
  );
}

// Choices for the view picker: pods, brands (active only, sorted by name), processes (by code) and
// active employees.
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

// What the cell editor needs: every active brand-process with its label, and which ones each
// employee is assigned to.
function editOptions(data: RosterMonthData): EditOptions {
  const assigned: Record<string, string[]> = {};
  for (const a of data.input.assignments) (assigned[a.employeeId] ??= []).push(a.brandProcessId);
  return {
    month: data.month,
    rosterVersion: data.rosterVersion,
    brandProcesses: data.input.brandProcesses
      .filter((bp) => bp.active)
      .map((bp) => ({ id: bp.id, label: `${bp.brandName} · ${bp.processCode}` }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    assigned,
  };
}

// The day to highlight (?day=) and the person whose cell to open (&edit=), ignored unless the day is
// a real date in this month (the URL can hold anything).
function focusFrom(
  params: Record<string, string | string[] | undefined>,
  month: MonthKey,
): GridFocus | null {
  const day = typeof params.day === "string" ? params.day : null;
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !isInMonth(day, month)) return null;
  const edit = typeof params.edit === "string" ? params.edit : null;
  return { date: day, employeeId: edit };
}
