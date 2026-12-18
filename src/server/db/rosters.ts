// [BACKEND · Supabase database access]
// What: Reads and saves rosters, roster entries and conflicts. Every write calls one SQL function,
//       so it is a single transaction.
// Why:  A failed save never leaves a half-written roster in the database.

import "server-only";
import type { MonthKey } from "@/lib/month";
import type { ConflictIdentity } from "@/lib/scheduler/summary";
import type { Conflict, CoverCandidate, EarnedCompOff, RosterEntry } from "@/lib/scheduler/types";
import { db } from "./client";
import type { Json, Tables } from "./database.types";
import { fetchAll } from "./fetchAll";

export type RosterRow = Tables<"rosters">;

/** "2027-01" -> "2027-01-01": rosters are keyed by the first day of their month. */
const monthStart = (month: MonthKey): string => `${month}-01`;

// The month's roster row (status, timestamps), or null if it hasn't been generated yet.
// maybeSingle() = zero or one row.
export async function getRoster(month: MonthKey): Promise<RosterRow | null> {
  const { data, error } = await db()
    .from("rosters")
    .select("*")
    .eq("month", monthStart(month))
    .maybeSingle();
  if (error) throw new Error(`Could not load the roster for ${month}: ${error.message}`);
  return data;
}

// Every cell of a roster, read page by page and renamed to the engine's RosterEntry shape. With
// `fromDate`, only that day and later (the end of the previous month is all the rest limit needs).
export async function getRosterEntries(
  rosterId: string,
  fromDate?: string,
): Promise<RosterEntry[]> {
  const rows = await fetchAll("roster entries", (from, to) => {
    const query = db()
      .from("roster_entries")
      .select("employee_id, date, status, brand_process_ids, is_manual_override")
      .eq("roster_id", rosterId);
    return (fromDate ? query.gte("date", fromDate) : query)
      .order("employee_id")
      .order("date")
      .range(from, to);
  });
  return rows.map((r) => ({
    employeeId: r.employee_id,
    date: r.date,
    status: r.status,
    brandProcessIds: r.brand_process_ids,
    isManualOverride: r.is_manual_override,
  }));
}

/** The last saved check's conflicts, to tell which are new or resolved after a change. */
export async function getStoredConflictKeys(rosterId: string): Promise<ConflictIdentity[]> {
  const rows = await fetchAll("conflicts", (from, to) =>
    db()
      .from("conflicts")
      .select("type, date, brand_process_id, employee_id")
      .eq("roster_id", rosterId)
      .order("id")
      .range(from, to),
  );
  return rows.map((r) => ({
    type: r.type,
    date: r.date,
    brandProcessId: r.brand_process_id,
    employeeId: r.employee_id,
  }));
}

// -------------------------------------------------------------------------------------------------
// Writes: each goes through one SQL function, so it is a single transaction.
// -------------------------------------------------------------------------------------------------

// Convert engine objects back to database column names, as JSON for the SQL functions.
const entryJson = (e: RosterEntry): Json => ({
  employee_id: e.employeeId,
  date: e.date,
  status: e.status,
  brand_process_ids: e.brandProcessIds,
  is_manual_override: e.isManualOverride,
});

const entriesJson = (entries: RosterEntry[]): Json => entries.map(entryJson);

const conflictsJson = (conflicts: Conflict[]): Json =>
  conflicts.map((c) => ({
    date: c.date,
    brand_process_id: c.brandProcessId,
    employee_id: c.employeeId,
    type: c.type,
    severity: c.severity,
    message: c.message,
    suggestion: { candidates: c.candidates satisfies CoverCandidate[] },
  }));

// Save a freshly generated roster through the SQL function save_roster_draft: it replaces the
// month's entries and conflicts in one transaction and returns the roster id.
export async function saveDraftRoster(
  month: MonthKey,
  entries: RosterEntry[],
  conflicts: Conflict[],
): Promise<string> {
  const { data, error } = await db().rpc("save_roster_draft", {
    p_month: monthStart(month),
    p_entries: entriesJson(entries),
    p_conflicts: conflictsJson(conflicts),
  });
  if (error) throw new Error(`Could not save the roster for ${month}: ${error.message}`);
  return data;
}

// Store a new conflict list for a roster (after Validate or an edit).
export async function replaceConflicts(rosterId: string, conflicts: Conflict[]): Promise<void> {
  const { error } = await db().rpc("replace_roster_conflicts", {
    p_roster_id: rosterId,
    p_conflicts: conflictsJson(conflicts),
  });
  if (error) throw new Error(`Could not save conflicts: ${error.message}`);
}

// Publish in one transaction: the final conflicts, the "published with errors" flag, and the
// comp-offs to credit.
export async function publishRoster(
  rosterId: string,
  conflicts: Conflict[],
  withErrors: boolean,
  compOffs: EarnedCompOff[],
): Promise<void> {
  const { error } = await db().rpc("publish_roster", {
    p_roster_id: rosterId,
    p_conflicts: conflictsJson(conflicts),
    p_with_errors: withErrors,
    p_comp_offs: compOffs.map((c) => ({
      employee_id: c.employeeId,
      earned_on: c.date,
      reason: "Worked a public holiday (credited when the roster was published)",
    })),
  });
  if (error) throw new Error(`Could not publish the roster: ${error.message}`);
}

/** An edit was made on a page drawn from an older version of the roster (someone changed it since). */
export class StaleRosterError extends Error {}

// PostgreSQL's code for "serialization_failure": save_manual_edit raises it when the roster's version
// is not the one the page was drawn from.
const STALE_VERSION_CODE = "40001";

/**
 * A manager's edit of one cell, saved with the re-checked conflicts and the draft status in ONE
 * transaction (the SQL function save_manual_edit). The cell is marked as a manual override, so
 * regeneration keeps it (W2). `expectedVersion` is the roster version the page was drawn from; if
 * the roster has changed since, nothing is written and StaleRosterError is thrown. Returns the new
 * version, so a fix that changes several cells can save them one after another.
 */
export async function saveManualEdit(
  rosterId: string,
  expectedVersion: number,
  entry: RosterEntry,
  conflicts: Conflict[],
): Promise<number> {
  const { data, error } = await db().rpc("save_manual_edit", {
    p_roster_id: rosterId,
    p_expected_version: expectedVersion,
    p_entry: entryJson(entry),
    p_conflicts: conflictsJson(conflicts),
  });
  if (error?.code === STALE_VERSION_CODE) throw new StaleRosterError(error.message);
  if (error) throw new Error(`Could not save the roster edit: ${error.message}`);
  return data;
}
