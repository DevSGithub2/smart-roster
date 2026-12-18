// [ENGINE · pure scheduling logic (no database, no UI)]
// Input and output shapes for the scheduling engine.
//
// The engine is pure (CLAUDE.md §5): it never touches the database, network or UI. The service layer
// maps database rows into these types, calls the engine, and saves the result. Keeping these types
// separate from database.types.ts means a schema change can't silently change scheduling behaviour.

import type { MonthKey } from "@/lib/month";

/** A calendar date, "YYYY-MM-DD". Plain strings avoid time-zone shifts (ASSUMPTIONS T2). */
export type ISODate = string;

// Weekday codes, Monday first. `as const` makes TypeScript treat the list as fixed, so the
// `Weekday` type below is exactly these 7 strings and a typo such as "MOM" is a compile error.
export const WEEKDAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

// The four ways a brand-process can define its working days (B1–B3, plus CUSTOM for chosen
// weekdays). The same values exist as an enum in the database.
export type CalendarRule = "ALL_DAYS" | "HOLIDAYS_OFF" | "SUNDAYS_AND_HOLIDAYS_OFF" | "CUSTOM";
export type EmployeeRole = "agent" | "pod_lead" | "floater";

// INPUT TYPES: what the engine is given. They mirror the database tables, but use camelCase names
// and only the fields the engine needs.
export type Employee = {
  id: string;
  name: string;
  podId: string;
  role: EmployeeRole;
  /** Weekly offs per Mon–Sun week: the count is a hard rule (ASSUMPTIONS E2). */
  weeklyOffCount: number;
  /** Preferred off days: a soft preference (ASSUMPTIONS E2, D7). */
  preferredOffDays: Weekday[];
  /** Max brand-processes this person can cover in one day (ASSUMPTIONS E5). */
  maxBrandProcessesPerDay: number;
  active: boolean;
};

/** One process run for one brand, with its own OPERATING CALENDAR (B7). */
export type BrandProcess = {
  id: string;
  brandId: string;
  brandName: string;
  /** The brand's pod: used to suggest same-pod cover first. */
  podId: string;
  processCode: string;
  calendarRule: CalendarRule;
  /** Weekdays it runs on, only for CUSTOM. */
  customDays: Weekday[];
  /** Only for CUSTOM: whether public holidays are off. */
  customHolidaysOff: boolean;
  /** Default people needed on a required day (ASSUMPTIONS C3). */
  minStaff: number;
  /** Per-weekday minimum staff, e.g. { SAT: 2 } (ASSUMPTIONS C4). */
  dayRules: Partial<Record<Weekday, number>>;
  shift: string;
  active: boolean;
};

export type Assignment = {
  employeeId: string;
  brandProcessId: string;
  kind: "primary" | "backup";
};

export type Holiday = { date: ISODate; name: string };

/** Date-specific minimum staff. Wins over every other rule for that date (ASSUMPTIONS C4). */
export type CoverageOverride = { brandProcessId: string; date: ISODate; minStaff: number };

export type Leave = {
  employeeId: string;
  startDate: ISODate;
  endDate: ISODate;
  type: "planned" | "sick" | "comp_off";
  status: "pending" | "approved" | "rejected";
};

/** An ad-hoc day an employee can't work, e.g. training (ASSUMPTIONS L3). */
export type UnavailableDay = { employeeId: string; date: ISODate; note: string | null };

/** Everything the engine needs to plan one month. */
export type SchedulerInput = {
  month: MonthKey;
  employees: Employee[];
  brandProcesses: BrandProcess[];
  assignments: Assignment[];
  holidays: Holiday[];
  coverageOverrides: CoverageOverride[];
  leaves: Leave[];
  unavailableDays: UnavailableDay[];
  /** Most days one person may work in a row; a longer stretch is an error (ASSUMPTIONS E9). */
  maxConsecutiveWorkDays: number;
  /**
   * employeeId -> working days in a row that end on the last day of the previous month, so a run
   * crossing the month boundary is counted whole. Missing = 0 (no earlier roster, or a rest day).
   */
  workRunBeforeMonth: Record<string, number>;
};

/** Why an employee cannot work on a day, before weekly offs are planned. */
export type AbsenceReason = "LEAVE" | "COMP_OFF" | "UNAVAILABLE";

// ---------------------------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------------------------

// The six things a person can be doing on a day. Only WORK can carry brand-processes.
export type EntryStatus = "WORK" | "WEEKLY_OFF" | "LEAVE" | "COMP_OFF" | "HOLIDAY" | "UNAVAILABLE";

/** What one employee does on one day. WORK with no brand-processes = on duty, free to help. */
export type RosterEntry = {
  employeeId: string;
  date: ISODate;
  status: EntryStatus;
  brandProcessIds: string[];
  /** Set by a manager edit; regeneration keeps it unchanged (ASSUMPTIONS W2). */
  isManualOverride: boolean;
};

/** Is a brand-process adequately staffed on a required day? (C3) */
export type CoverageStatus = "MET" | "SHORT" | "UNCOVERED";

export type CoverageCell = {
  date: ISODate;
  brandProcessId: string;
  required: number;
  /** Employees covering it that day, sorted by id. */
  assigned: string[];
  status: CoverageStatus;
};

/** A comp-off earned by working a public holiday (ASSUMPTIONS L5, D2). */
export type EarnedCompOff = { employeeId: string; date: ISODate };

export type GenerateOptions = {
  /** Manager-edited cells from the current roster. They are kept exactly as they are. */
  lockedEntries?: RosterEntry[];
};

// Every kind of problem the validator can report. Each value is tagged with the requirement it
// covers (D1–D7); the database has the same list as an enum.
export type ConflictType =
  | "NO_COVERAGE" // D1: required, nobody covering, no absence to blame
  | "UNDER_MIN_STAFF" // D4: some cover, but fewer than needed
  | "OFF_OR_LEAVE_ON_REQUIRED_DAY" // D3: the gap is caused by an assigned person being away
  | "OVER_CAPACITY" // D2: more brand-processes than the person's daily limit
  | "SHIFT_CLASH" // D2: two different shifts on one day
  | "MULTI_BRAND_GAP" // D5: one person's absence affects 2+ brands
  | "WEEKLY_OFF_MISSING" // D6: fewer weekly offs than the person is entitled to (hard rule)
  | "TOO_MANY_CONSECUTIVE_DAYS" // D6: more working days in a row than the company limit (hard rule)
  | "PREFERENCE_VIOLATED"; // D6/D7: preferred off day not given (soft)

/** error = a hard rule is broken; warning = a preference is not met (D7). */
export type Severity = "error" | "warning";

/** Someone who could fill a gap, and why they were suggested. */
export type CoverCandidate = {
  employeeId: string;
  reason: string;
  /** How many more brand-processes they can take on that day. */
  capacityLeft: number;
  /** Covering would mean working a public holiday (earns a comp-off). */
  onHoliday: boolean;
};

export type Conflict = {
  type: ConflictType;
  severity: Severity;
  date: ISODate;
  brandProcessId: string | null;
  employeeId: string | null;
  /** Plain-English explanation: what is wrong and why (C5). */
  message: string;
  /** Who could fix a coverage gap. Empty = nobody available: needs a manager decision (D8). */
  candidates: CoverCandidate[];
};

export type ValidationResult = {
  coverage: CoverageCell[];
  conflicts: Conflict[];
};

// What generateRoster returns: the same coverage and conflicts as validateRoster, plus the roster
// entries themselves and the comp-offs earned by working public holidays.
export type GeneratedRoster = ValidationResult & {
  entries: RosterEntry[];
  compOffsEarned: EarnedCompOff[];
};
