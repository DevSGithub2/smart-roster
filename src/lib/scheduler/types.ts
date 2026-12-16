// Input and output shapes for the scheduling engine.
//
// The engine is pure (CLAUDE.md §5): it never touches the database, network or UI. The service layer
// maps database rows into these types, calls the engine, and saves the result. Keeping these types
// separate from database.types.ts means a schema change can't silently change scheduling behaviour.

import type { MonthKey } from "@/lib/month";

/** A calendar date, "YYYY-MM-DD". Plain strings avoid time-zone shifts (ASSUMPTIONS T2). */
export type ISODate = string;

export const WEEKDAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export type CalendarRule = "ALL_DAYS" | "HOLIDAYS_OFF" | "SUNDAYS_AND_HOLIDAYS_OFF" | "CUSTOM";
export type EmployeeRole = "agent" | "pod_lead" | "floater";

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
};

/** Why an employee cannot work on a day, before weekly offs are planned. */
export type AbsenceReason = "LEAVE" | "COMP_OFF" | "UNAVAILABLE";

// ---------------------------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------------------------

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

export type GeneratedRoster = {
  entries: RosterEntry[];
  coverage: CoverageCell[];
  compOffsEarned: EarnedCompOff[];
};
