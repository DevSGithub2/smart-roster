// [SHARED HELPER · pure view builder]
// Shapes of the roster views (CLAUDE.md §3E). Built by buildRosterView.ts, drawn by RosterGrid.

import type { MonthKey } from "@/lib/month";
import type {
  Conflict,
  CoverageCell,
  CoverageStatus,
  EntryStatus,
  ISODate,
  RosterEntry,
  SchedulerInput,
  Severity,
} from "@/lib/scheduler/types";

export type PodInfo = { id: string; name: string; leadEmployeeId: string | null };
export type ProcessInfo = { id: string; code: string; name: string };

/** Everything a roster view needs for one month (loaded once, then filtered per view). */
export type RosterMonthData = {
  month: MonthKey;
  /** The saved roster's version (rosters.version): sent back with an edit, to catch a stale page. */
  rosterVersion: number;
  input: SchedulerInput;
  pods: PodInfo[];
  processes: ProcessInfo[];
  entries: RosterEntry[];
  coverage: CoverageCell[];
  conflicts: Conflict[];
  /** Today's date if it falls in the month, to highlight its column. */
  today: ISODate | null;
};

/** Which slice of the roster to show. Process views are keyed by code (e.g. "CS"). */
export type RosterScope =
  { kind: "company" } | { kind: "pod" | "brand" | "process" | "employee"; id: string };

export type GridDay = {
  date: ISODate;
  dayOfMonth: number;
  weekday: string;
  isSunday: boolean;
  holiday: string | null;
  isToday: boolean;
};

export type GridCell = {
  status: EntryStatus | "NONE";
  /** Short text inside the cell; the status colour always comes with it. */
  label: string;
  /** Full sentence for the tooltip and screen readers. */
  title: string;
  flag: Severity | null;
  manual: boolean;
  brandProcessIds: string[];
};

// A row = one employee (name, role, link, one cell per day); a group = a titled block of rows.
export type GridRow = { id: string; name: string; detail: string; href: string; cells: GridCell[] };
export type GridGroup = { id: string; title: string; href: string | null; rows: GridRow[] };

// One coverage symbol, and one coverage row per brand-process.
export type CoverageCellView = { state: CoverageStatus | "CLOSED"; title: string };
export type CoverageRowView = {
  id: string;
  label: string;
  href: string;
  cells: CoverageCellView[];
};

export type EmployeeSummary = {
  counts: { label: string; status: EntryStatus; days: number }[];
  assignments: { label: string; kind: "primary" | "backup"; href: string }[];
};

export type RosterView = {
  title: string;
  description: string;
  days: GridDay[];
  groups: GridGroup[];
  coverage: CoverageRowView[];
  /** People in this view working on each day (E6). */
  workingPerDay: number[];
  employeeSummary: EmployeeSummary | null;
};
