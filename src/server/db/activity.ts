// [BACKEND · Supabase database access]
// What: Reads and writes the activity_log table: add an entry, list the newest, count unread,
//       mark one or all read, and look up names for the entry text.
// Why:  Every Supabase query lives in src/server/db (CLAUDE.md §5); the notification bell and the
//       activity service only call these functions.

import "server-only";
import { db } from "./client";
import type { Database } from "./database.types";

export type ActivityRow = Database["public"]["Tables"]["activity_log"]["Row"];
export type NewActivity = Database["public"]["Tables"]["activity_log"]["Insert"];

/** How many entries are kept. Older ones are deleted, so the table never grows without limit. */
const KEEP = 200;

/** Add one entry, then trim the log to the newest KEEP entries. */
export async function insertActivity(entry: NewActivity): Promise<void> {
  const { error } = await db().from("activity_log").insert(entry);
  if (error) throw new Error(`Could not record activity: ${error.message}`);

  // Find the oldest entry we keep (number KEEP, newest first); delete anything older.
  const { data: cutoff } = await db()
    .from("activity_log")
    .select("created_at")
    .order("created_at", { ascending: false })
    .range(KEEP - 1, KEEP - 1)
    .maybeSingle();
  if (cutoff) await db().from("activity_log").delete().lt("created_at", cutoff.created_at);
}

/** The newest entries for the bell's list, plus how many are unread in total. */
export async function listActivity(
  limit: number,
): Promise<{ entries: ActivityRow[]; unread: number }> {
  // Both queries at once: the list, and a count-only query for the unread badge.
  const [list, unread] = await Promise.all([
    db().from("activity_log").select("*").order("created_at", { ascending: false }).limit(limit),
    db().from("activity_log").select("id", { count: "exact", head: true }).is("read_at", null),
  ]);
  if (list.error) throw new Error(`Could not load activity: ${list.error.message}`);
  if (unread.error) throw new Error(`Could not count activity: ${unread.error.message}`);
  return { entries: list.data, unread: unread.count ?? 0 };
}

/**
 * Mark one entry read (by id), or every entry (null): stamp it with the current time. Entries
 * already read keep their first read time.
 */
export async function markActivityRead(id: string | null): Promise<void> {
  const unread = db()
    .from("activity_log")
    .update({ read_at: new Date().toISOString() })
    .is("read_at", null);
  const { error } = await (id === null ? unread : unread.eq("id", id));
  if (error) throw new Error(`Could not mark activity read: ${error.message}`);
}

/** An employee's name for entry text, or null if the id is unknown. */
export async function employeeName(id: string): Promise<string | null> {
  const { data } = await db().from("employees").select("name").eq("id", id).maybeSingle();
  return data?.name ?? null;
}

/** "Inkwell Books · CS" for a brand-process id, or null if unknown. */
export async function brandProcessLabel(id: string): Promise<string | null> {
  const { data } = await db()
    .from("brand_processes")
    .select("brands(name), processes(code)")
    .eq("id", id)
    .maybeSingle();
  if (!data?.brands || !data.processes) return null;
  return `${data.brands.name} · ${data.processes.code}`;
}
