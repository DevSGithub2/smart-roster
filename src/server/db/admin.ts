// [BACKEND · Supabase database access]
// What: Insert, update, delete and list rows for the management pages, turning database errors into
//       friendly messages.
// Why:  Keeps every Supabase query in src/server/db (CLAUDE.md §5).

import "server-only";
import { db } from "./client";
import type { Database, TablesInsert } from "./database.types";
import { fetchAll } from "./fetchAll";

export type AdminTable = Exclude<
  keyof Database["public"]["Tables"],
  "rosters" | "roster_entries" | "conflicts"
>;

/** A database refusal turned into a sentence for the manager (the raw error goes to the log). */
export class FriendlyDbError extends Error {}

function friendly(error: { code?: string; message: string }, action: string): never {
  console.error(`[admin] ${action} failed:`, error);
  switch (error.code) {
    case "23505":
      throw new FriendlyDbError(
        "That already exists: names, dates and assignments must be unique.",
      );
    case "23503":
      throw new FriendlyDbError(
        "It is still in use (for example a pod with employees, or a process a brand runs). Move or remove those first.",
      );
    case "23514":
      throw new FriendlyDbError("A value is outside the allowed range.");
    default:
      throw new Error(`${action}: ${error.message}`);
  }
}

// supabase-js can't type a table chosen at run time. Every admin table has an `id` column, so the
// query is written against one concrete table ("holidays") and the values are typed per table at the
// call sites; the entity's Zod schema has already checked them.
const tableOf = (table: AdminTable) => db().from(table as "holidays");

export async function insertRow<T extends AdminTable>(
  table: T,
  values: TablesInsert<T>,
): Promise<string> {
  const { data, error } = await tableOf(table)
    .insert(values as never)
    .select("id")
    .single();
  if (error) friendly(error, `insert into ${table}`);
  return data.id;
}

export async function updateRow<T extends AdminTable>(
  table: T,
  id: string,
  values: Partial<TablesInsert<T>>,
): Promise<void> {
  const { error, count } = await tableOf(table)
    .update(values as never, { count: "exact" })
    .eq("id", id);
  if (error) friendly(error, `update ${table}`);
  if (count === 0) throw new FriendlyDbError("It no longer exists. Reload the page.");
}

export async function deleteRow(table: AdminTable, id: string): Promise<void> {
  const { error } = await tableOf(table).delete().eq("id", id);
  if (error) friendly(error, `delete from ${table}`);
}

/** Every row of a table, in a stable order, for the management pages. */
export async function listRows<T extends AdminTable>(
  table: T,
  orderBy: string,
): Promise<Database["public"]["Tables"][T]["Row"][]> {
  const rows = await fetchAll(table, (from, to) =>
    tableOf(table)
      .select("*")
      .order(orderBy as "date")
      .order("id")
      .range(from, to),
  );
  return rows as unknown as Database["public"]["Tables"][T]["Row"][];
}
