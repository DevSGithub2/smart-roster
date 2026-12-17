// [ENGINE · pure scheduling logic (no database, no UI)]
// Shared wording for conflict messages, so every message names things the same way.

import type { SchedulerContext } from "./context";
import type { EntryStatus } from "./types";

export const OFF_STATUSES: ReadonlySet<EntryStatus> = new Set([
  "WEEKLY_OFF",
  "LEAVE",
  "COMP_OFF",
  "UNAVAILABLE",
]);

// How each status reads in a sentence: "Priya Sharma is on leave".
const AWAY_PHRASE: Record<EntryStatus, string> = {
  WEEKLY_OFF: "on weekly off",
  LEAVE: "on leave",
  COMP_OFF: "on a comp-off",
  UNAVAILABLE: "marked unavailable",
  HOLIDAY: "on a public holiday",
  WORK: "working",
};

export const awayPhrase = (status: EntryStatus): string => AWAY_PHRASE[status];

/** "Lumen Skincare · CS" */
export function bpLabel(ctx: SchedulerContext, brandProcessId: string): string {
  const bp = ctx.brandProcessById.get(brandProcessId);
  return bp ? `${bp.brandName} · ${bp.processCode}` : "a removed brand-process";
}

// An employee's name, or a neutral phrase if the record was deleted.
export function personName(ctx: SchedulerContext, employeeId: string): string {
  return ctx.employeeById.get(employeeId)?.name ?? "a removed employee";
}

/** "1 person" / "2 people" */
export const people = (n: number): string => `${n} ${n === 1 ? "person" : "people"}`;

/** "A", "A and B", "A, B and C" */
export function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
