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

// Every cell of a roster, read page by page and renamed to the engine's RosterEntry shape.
export async function getRosterEntries(rosterId: string): Promise<RosterEntry[]> {
  const rows = await fetchAll("roster entries", (from, to) =>
    db()
      .from("roster_entries")
      .select("employee_id, date, status, brand_process_ids, is_manual_override")
      .eq("roster_id", rosterId)
      .order("employee_id")
      .order("date")
      .range(from, to),
  );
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
const entriesJson = (entries: RosterEntry[]): Json =>
  entries.map((e) => ({
    employee_id: e.employeeId,
    date: e.date,
    status: e.status,
    brand_process_ids: e.brandProcessIds,
    is_manual_override: e.isManualOverride,
  }));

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

/** A manager's edit of one cell. Marked as a manual override so regeneration keeps it (W2). */
export async function saveManualEntry(rosterId: string, entry: RosterEntry): Promise<void> {
  const { error } = await db().from("roster_entries").upsert(
    {
      roster_id: rosterId,
      employee_id: entry.employeeId,
      date: entry.date,
      status: entry.status,
      brand_process_ids: entry.brandProcessIds,
      is_manual_override: true,
    },
    // upsert = update the cell if it exists, insert it if not. The unique key (roster, employee,
    // date) decides which.
    { onConflict: "roster_id,employee_id,date" },
  );
  if (error) throw new Error(`Could not save the roster cell: ${error.message}`);
}

/** Editing a published roster moves it back to draft until it is re-published (W1). */
export async function markRosterDraft(rosterId: string): Promise<void> {
  const { error } = await db()
    .from("rosters")
    .update({ status: "draft" })
    .eq("id", rosterId)
    .eq("status", "published");
  if (error) throw new Error(`Could not update the roster status: ${error.message}`);
}
