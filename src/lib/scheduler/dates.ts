// [ENGINE · pure scheduling logic (no database, no UI)]
// Date helpers for "YYYY-MM-DD" strings. Every calculation runs in UTC, so the server's or the
// viewer's time zone can never move a date to the previous or next day.

import type { MonthKey } from "@/lib/month";
import { type ISODate, type Weekday, WEEKDAYS } from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;

function toUtc(date: ISODate): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUtc(ms: number): ISODate {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(date: ISODate, days: number): ISODate {
  return fromUtc(toUtc(date) + days * DAY_MS);
}

export function weekdayOf(date: ISODate): Weekday {
  // getUTCDay(): 0 = Sunday … 6 = Saturday. Our weeks start on Monday (ASSUMPTIONS T3).
  return WEEKDAYS[(new Date(toUtc(date)).getUTCDay() + 6) % 7];
}

/** Every date from start to end, inclusive. Empty if end is before start. */
export function eachDay(start: ISODate, end: ISODate): ISODate[] {
  const days: ISODate[] = [];
  for (let ms = toUtc(start); ms <= toUtc(end); ms += DAY_MS) days.push(fromUtc(ms));
  return days;
}

export function monthDays(month: MonthKey): ISODate[] {
  const [y, m] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate(); // day 0 of next month = last day of this one
  return eachDay(`${month}-01`, `${month}-${String(lastDay).padStart(2, "0")}`);
}

export function isInMonth(date: ISODate, month: MonthKey): boolean {
  return date.startsWith(`${month}-`);
}

/** The month's days grouped into Monday–Sunday weeks; the first and last may be partial. */
export function weeksOfMonth(month: MonthKey): ISODate[][] {
  const weeks: ISODate[][] = [];
  for (const date of monthDays(month)) {
    if (weeks.length === 0 || weekdayOf(date) === "MON") weeks.push([]);
    weeks[weeks.length - 1].push(date);
  }
  return weeks;
}

/** Human-readable day for messages, e.g. "Sun 10 Jan". */
export function formatDay(date: ISODate): string {
  return new Date(toUtc(date)).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}
