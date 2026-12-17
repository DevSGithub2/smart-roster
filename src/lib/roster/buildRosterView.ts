// [SHARED HELPER · pure view builder]
// Month data + scope -> what the roster grid draws. Pure, so every view is unit-tested.

import { humanize } from "@/lib/labels";
import { formatDay, monthDays, weekdayOf } from "@/lib/scheduler/dates";
import type { BrandProcess, EntryStatus, RosterEntry, Severity } from "@/lib/scheduler/types";
import { rosterHref } from "./links";
import { resolveScope, type ResolvedScope } from "./scope";
import type {
  CoverageRowView,
  EmployeeSummary,
  GridCell,
  GridDay,
  RosterMonthData,
  RosterScope,
  RosterView,
} from "./types";

// A short code (inside a cell) and long text (tooltips, legend) for each status.
export const STATUS_TEXT: Record<EntryStatus, { short: string; long: string }> = {
  WORK: { short: "W", long: "Working" },
  WEEKLY_OFF: { short: "Off", long: "Weekly off" },
  LEAVE: { short: "L", long: "On leave" },
  COMP_OFF: { short: "CO", long: "Comp-off" },
  HOLIDAY: { short: "H", long: "Public holiday" },
  UNAVAILABLE: { short: "NA", long: "Unavailable" },
};

export function buildRosterView(data: RosterMonthData, scope: RosterScope): RosterView | null {
  // Step 1: who and what this view shows (scope.ts). null = unknown id.
  const resolved = resolveScope(data, scope);
  if (!resolved) return null;

  // Step 2: the column headers, one per day, with weekday, holiday name and a "today" flag.
  const holidays = new Map(data.input.holidays.map((h) => [h.date, h.name]));
  const days: GridDay[] = monthDays(data.month).map((date) => ({
    date,
    dayOfMonth: Number(date.slice(8)),
    weekday: formatDay(date).slice(0, 3),
    isSunday: weekdayOf(date) === "SUN",
    holiday: holidays.get(date) ?? null,
    isToday: date === data.today,
  }));

  const bpById = new Map(data.input.brandProcesses.map((bp) => [bp.id, bp]));
  const inScope = new Set(resolved.brandProcesses.map((bp) => bp.id));
  const entries = new Map(data.entries.map((e) => [`${e.employeeId}|${e.date}`, e]));
  // Step 3: which person-days have a conflict. An error beats a warning on the same day.
  const flags = new Map<string, Severity>();
  for (const c of data.conflicts) {
    if (!c.employeeId) continue;
    const key = `${c.employeeId}|${c.date}`;
    if (flags.get(key) !== "error") flags.set(key, c.severity);
  }
  const label = (id: string): string => {
    const bp = bpById.get(id);
    return bp ? `${bp.brandName} · ${bp.processCode}` : "removed brand-process";
  };

  /** Inside a WORK cell: what this view cares about (process codes on a brand view, etc.). */
  const workLabel = (entry: RosterEntry): string => {
    const relevant = entry.brandProcessIds.filter((id) => inScope.has(id));
    if (entry.brandProcessIds.length === 0) return "•";
    if (scope.kind === "brand" || scope.kind === "process") {
      if (relevant.length === 0) return "•";
      const first = bpById.get(relevant[0]);
      const text =
        scope.kind === "brand"
          ? (first?.processCode ?? "?")
          : (first?.brandName.slice(0, 3).toUpperCase() ?? "?");
      return relevant.length > 1 ? `${text}+${relevant.length - 1}` : text;
    }
    return String(entry.brandProcessIds.length);
  };

  // Step 4: build one cell: its short label, a full-sentence tooltip, the conflict ring and the
  // manual-edit mark.
  const cellFor = (employeeId: string, name: string, day: GridDay): GridCell => {
    const key = `${employeeId}|${day.date}`;
    const entry = entries.get(key);
    const when = `${name} · ${formatDay(day.date)}`;
    if (!entry)
      return {
        status: "NONE",
        label: "",
        title: `${when}: not planned`,
        flag: null,
        manual: false,
        brandProcessIds: [],
      };
    const text = STATUS_TEXT[entry.status];
    const detail =
      entry.status === "WORK"
        ? entry.brandProcessIds.length > 0
          ? `working on ${entry.brandProcessIds.map(label).join(", ")}`
          : "on duty, free to cover"
        : text.long.toLowerCase() + (day.holiday ? ` (${day.holiday})` : "");
    const flag = flags.get(key) ?? null;
    return {
      status: entry.status,
      label: entry.status === "WORK" ? workLabel(entry) : text.short,
      title: `${when}: ${detail}${entry.isManualOverride ? " · edited by hand" : ""}${flag ? ` · has a ${flag}, see Overview` : ""}`,
      flag,
      manual: entry.isManualOverride,
      brandProcessIds: entry.brandProcessIds,
    };
  };

  // Step 5: rows grouped the way the scope says; pod leads and floaters get their role next to
  // their name.
  const groups = resolved.groups.map((g) => ({
    id: g.id,
    title: g.title,
    href: g.href,
    rows: g.employees.map((e) => ({
      id: e.id,
      name: e.name,
      detail: e.role === "agent" ? "" : humanize(e.role),
      href: rosterHref({ kind: "employee", id: e.id }, data.month),
      cells: days.map((d) => cellFor(e.id, e.name, d)),
    })),
  }));

  // Step 6: put it together, with the coverage rows, the daily working count and (employee view
  // only) the summary card.
  const rows = groups.flatMap((g) => g.rows);
  return {
    title: resolved.title,
    description: resolved.description,
    days,
    groups,
    coverage: coverageRows(data, resolved.brandProcesses, days),
    workingPerDay: days.map((_, i) => rows.filter((r) => r.cells[i].status === "WORK").length),
    employeeSummary:
      scope.kind === "employee" ? employeeSummary(data, resolved, rows[0]?.cells ?? []) : null,
  };
}

function coverageRows(
  data: RosterMonthData,
  bps: BrandProcess[],
  days: GridDay[],
): CoverageRowView[] {
  const names = new Map(data.input.employees.map((e) => [e.id, e.name]));
  const cells = new Map(data.coverage.map((c) => [`${c.brandProcessId}|${c.date}`, c]));
  return [...bps]
    .sort(
      (a, b) =>
        a.brandName.localeCompare(b.brandName) || a.processCode.localeCompare(b.processCode),
    )
    .map((bp) => ({
      id: bp.id,
      label: `${bp.brandName} · ${bp.processCode}`,
      href: rosterHref({ kind: "brand", id: bp.brandId }, data.month),
      cells: days.map((d) => {
        const cell = cells.get(`${bp.id}|${d.date}`);
        const when = `${bp.brandName} · ${bp.processCode} · ${formatDay(d.date)}`;
        if (!cell) return { state: "CLOSED" as const, title: `${when}: not an operating day` };
        const who = cell.assigned.map((id) => names.get(id) ?? "removed employee").join(", ");
        return {
          state: cell.status,
          title: `${when}: needs ${cell.required}, has ${cell.assigned.length}${who ? ` (${who})` : ""}`,
        };
      }),
    }));
}

// Employee view only: days per status, and their assignments (primary first).
function employeeSummary(
  data: RosterMonthData,
  resolved: ResolvedScope,
  cells: GridCell[],
): EmployeeSummary {
  const person = resolved.groups[0].employees[0];
  const statuses: EntryStatus[] = [
    "WORK",
    "WEEKLY_OFF",
    "HOLIDAY",
    "LEAVE",
    "COMP_OFF",
    "UNAVAILABLE",
  ];
  return {
    counts: statuses.map((status) => ({
      status,
      label: STATUS_TEXT[status].long,
      days: cells.filter((c) => c.status === status).length,
    })),
    assignments: data.input.assignments
      .filter((a) => a.employeeId === person.id)
      .flatMap((a) => {
        const bp = data.input.brandProcesses.find((b) => b.id === a.brandProcessId);
        return bp
          ? [
              {
                label: `${bp.brandName} · ${bp.processCode}`,
                kind: a.kind,
                href: rosterHref({ kind: "brand", id: bp.brandId }, data.month),
              },
            ]
          : [];
      })
      .sort((a, b) =>
        a.kind === b.kind ? a.label.localeCompare(b.label) : a.kind === "primary" ? -1 : 1,
      ),
  };
}
