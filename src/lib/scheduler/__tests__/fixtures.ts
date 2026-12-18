// [TEST · helper]
// Test data builders: each test states only what matters to it; everything else gets a default.
import type {
  Assignment,
  BrandProcess,
  Employee,
  GeneratedRoster,
  Leave,
  RosterEntry,
  SchedulerInput,
} from "../types";

// January 2027: Fri 1 Jan (holiday), Sundays 3/10/17/24/31, Thu 14 Jan (holiday), Tue 26 Jan (holiday).
export const JAN_2027 = "2027-01";
export const JAN_HOLIDAYS = [
  { date: "2027-01-01", name: "New Year's Day" },
  { date: "2027-01-14", name: "Makar Sankranti" },
  { date: "2027-01-26", name: "Republic Day" },
];

// Builders with defaults: a test passes only the fields it cares about, and `...overrides` replaces
// those defaults.
export function brandProcess(overrides: Partial<BrandProcess> = {}): BrandProcess {
  return {
    id: "bp-1",
    brandId: "brand-1",
    brandName: "Test Brand",
    podId: "pod-1",
    processCode: "CS",
    calendarRule: "ALL_DAYS",
    customDays: [],
    customHolidaysOff: true,
    minStaff: 1,
    dayRules: {},
    shift: "DAY",
    active: true,
    ...overrides,
  };
}

export function employee(overrides: Partial<Employee> = {}): Employee {
  return {
    id: "emp-1",
    name: "Test Person",
    podId: "pod-1",
    role: "agent",
    weeklyOffCount: 1,
    preferredOffDays: [],
    maxBrandProcessesPerDay: 4,
    active: true,
    ...overrides,
  };
}

/**
 * The longest days-in-a-row limit the app allows. Tests about preferred days and weekly-off
 * choices use it so that the limit does not decide where the offs fall (the limit has its own
 * tests in workRunLimit.test.ts).
 */
export const LONGEST_STRETCH_ALLOWED = 14;

export function schedulerInput(overrides: Partial<SchedulerInput> = {}): SchedulerInput {
  return {
    month: JAN_2027,
    employees: [],
    brandProcesses: [],
    assignments: [],
    holidays: JAN_HOLIDAYS,
    coverageOverrides: [],
    leaves: [],
    unavailableDays: [],
    maxConsecutiveWorkDays: 6,
    workRunBeforeMonth: {},
    ...overrides,
  };
}

// Small helpers to build assignments and leaves and to read results, so each test stays short.
export const primary = (employeeId: string, brandProcessId: string): Assignment => ({
  employeeId,
  brandProcessId,
  kind: "primary",
});
export const backup = (employeeId: string, brandProcessId: string): Assignment => ({
  employeeId,
  brandProcessId,
  kind: "backup",
});

export const entry = (roster: GeneratedRoster, employeeId: string, date: string): RosterEntry =>
  roster.entries.find((e) => e.employeeId === employeeId && e.date === date)!;
export const gaps = (roster: GeneratedRoster): string[] =>
  roster.coverage.filter((c) => c.status !== "MET").map((c) => `${c.date} ${c.brandProcessId}`);
export const leave = (employeeId: string, startDate: string, endDate = startDate): Leave => ({
  employeeId,
  startDate,
  endDate,
  type: "planned",
  status: "approved",
});
export const offDays = (roster: GeneratedRoster, employeeId: string): string[] =>
  roster.entries
    .filter((e) => e.employeeId === employeeId && e.status === "WEEKLY_OFF")
    .map((e) => e.date);
