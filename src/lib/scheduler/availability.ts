// [ENGINE · pure scheduling logic (no database, no UI)]
// EMPLOYEE SCHEDULE (part 1): who is away, when, and why, before weekly offs are planned.
// Weekly offs are not here: they are decided by the generator (Step 5), because choosing them
// depends on coverage needs.

import { eachDay, isInMonth } from "./dates";
import type { AbsenceReason, ISODate, SchedulerInput } from "./types";

/** employeeId -> (date -> reason). Only days inside the month, only active employees. */
export type AbsenceMap = Map<string, Map<ISODate, AbsenceReason>>;

// If two records cover the same day, the stronger reason is shown (approved leave beats an
// ad-hoc "unavailable" note). Either way the person is unavailable that day.
const PRIORITY: Record<AbsenceReason, number> = { LEAVE: 3, COMP_OFF: 2, UNAVAILABLE: 1 };

export function buildAbsences(input: SchedulerInput): AbsenceMap {
  // Only active employees matter: leave for someone who has left is ignored.
  const active = new Set(input.employees.filter((e) => e.active).map((e) => e.id));
  const absences: AbsenceMap = new Map();

  // Helper: record one away-day for one person, keeping the stronger reason if that day is already
  // marked.
  const mark = (employeeId: string, date: ISODate, reason: AbsenceReason): void => {
    if (!active.has(employeeId) || !isInMonth(date, input.month)) return;
    const days = absences.get(employeeId) ?? new Map<ISODate, AbsenceReason>();
    const current = days.get(date);
    if (!current || PRIORITY[reason] > PRIORITY[current]) days.set(date, reason);
    absences.set(employeeId, days);
  };

  for (const leave of input.leaves) {
    // Only approved leave affects the roster. Pending and rejected leave is ignored (ASSUMPTIONS L1).
    if (leave.status !== "approved") continue;
    const reason: AbsenceReason = leave.type === "comp_off" ? "COMP_OFF" : "LEAVE";
    // A leave can span two months: only the days in this month are marked.
    for (const date of eachDay(leave.startDate, leave.endDate))
      mark(leave.employeeId, date, reason);
  }
  // One-off unavailable days (training, an outage) are marked the same way, with the weakest
  // reason.
  for (const day of input.unavailableDays) mark(day.employeeId, day.date, "UNAVAILABLE");

  return absences;
}

// Lookup used by other steps: why is this person away on this date? undefined = not away.
export function absenceOn(
  absences: AbsenceMap,
  employeeId: string,
  date: ISODate,
): AbsenceReason | undefined {
  return absences.get(employeeId)?.get(date);
}
