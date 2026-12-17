// [SHARED HELPER]
// What: Month helpers: read ?month= safely, move to the previous or next month, format 'January
//       2027'.
// Why:  The month is in the URL, so it must be checked before use; a bad value falls back to the
//       demo month.

import { DEFAULT_MONTH } from "@/lib/config";

/** A month in "YYYY-MM" form, e.g. "2027-01". Used in URLs as ?month=. */
export type MonthKey = string;

// A valid month: a 4-digit year, a dash, and 01–12.
const MONTH_KEY = /^(\d{4})-(0[1-9]|1[0-2])$/;

// Type guard: true only for strings like "2027-01", after which TypeScript treats the value as a
// MonthKey.
export function isMonthKey(value: unknown): value is MonthKey {
  return typeof value === "string" && MONTH_KEY.test(value);
}

/** Reads ?month= safely: anything malformed falls back to the demo month. */
export function parseMonth(value: string | string[] | null | undefined): MonthKey {
  const raw = Array.isArray(value) ? value[0] : value;
  return isMonthKey(raw) ? raw : DEFAULT_MONTH;
}

// Move forward or back by `delta` months, e.g. shiftMonth("2027-01", -1) = "2026-12".
export function shiftMonth(month: MonthKey, delta: number): MonthKey {
  const [year, mon] = month.split("-").map(Number);
  // Work in "months since year 0" so December + 1 rolls over to January correctly.
  const total = year * 12 + (mon - 1) + delta;
  const nextYear = Math.floor(total / 12);
  const nextMonth = (total % 12) + 1;
  return `${nextYear}-${String(nextMonth).padStart(2, "0")}`;
}

/** "January 2027", or "Jan 2027" with style "short" (used on narrow screens). */
export function formatMonth(month: MonthKey, style: "long" | "short" = "long"): string {
  const [year, mon] = month.split("-").map(Number);
  // UTC avoids the viewer's time zone shifting the date into the previous month.
  return new Date(Date.UTC(year, mon - 1, 1)).toLocaleDateString("en-IN", {
    month: style,
    year: "numeric",
    timeZone: "UTC",
  });
}
