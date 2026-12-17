import "server-only";
import type { PodInfo, ProcessInfo } from "@/lib/roster/types";
import { db } from "./client";
import { fetchAll } from "./fetchAll";

// Names the engine doesn't need but the views do: pods (with their lead) and process names.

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

export async function getProcesses(): Promise<ProcessInfo[]> {
  return fetchAll("processes", (from, to) =>
    db().from("processes").select("id, code, name").order("code").order("id").range(from, to),
  );
}
