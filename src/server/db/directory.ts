// [BACKEND · Supabase database access]
// What: Loads pod names (with their lead) and process names for the roster views.
// Why:  The engine doesn't need names, but the screens do.

import "server-only";
import type { PodInfo, ProcessInfo } from "@/lib/roster/types";
import { db } from "./client";
import { fetchAll } from "./fetchAll";

// Names the engine doesn't need but the views do: pods (with their lead) and process names.

// Pods with their lead, sorted by name.
export async function getPods(): Promise<PodInfo[]> {
  const rows = await fetchAll("pods", (from, to) =>
    db()
      .from("pods")
      .select("id, name, lead_employee_id")
      .order("name")
      .order("id")
      .range(from, to),
  );
  return rows.map((r) => ({ id: r.id, name: r.name, leadEmployeeId: r.lead_employee_id }));
}

// Every process (code and name), sorted by code.
export async function getProcesses(): Promise<ProcessInfo[]> {
  return fetchAll("processes", (from, to) =>
    db().from("processes").select("id, code, name").order("code").order("id").range(from, to),
  );
}
