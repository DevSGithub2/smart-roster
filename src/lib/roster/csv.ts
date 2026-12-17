// [SHARED HELPER · pure view builder]
// Roster -> CSV (optional feature §6 #5): one row per employee per day, for spreadsheets or payroll.

import type { RosterMonthData } from "./types";

/**
 * Quote every field, and neutralise text a spreadsheet would run as a formula (CSV injection),
 * since names and notes are typed by users.
 */
export function csvField(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function rosterToCsv(data: RosterMonthData): string {
  const employees = new Map(data.input.employees.map((e) => [e.id, e]));
  const pods = new Map(data.pods.map((p) => [p.id, p.name]));
  const bps = new Map(
    data.input.brandProcesses.map((bp) => [bp.id, `${bp.brandName} · ${bp.processCode}`]),
  );
  // One CSV row per roster entry, sorted by date then name, with the pod, status and
  // brand-processes covered.
  const rows = [...data.entries]
    .filter((e) => employees.has(e.employeeId))
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        employees.get(a.employeeId)!.name.localeCompare(employees.get(b.employeeId)!.name),
    )
    .map((e) => {
      const person = employees.get(e.employeeId)!;
      return [
        e.date,
        person.name,
        pods.get(person.podId) ?? "",
        e.status,
        e.brandProcessIds.map((id) => bps.get(id) ?? "removed").join("; "),
        e.isManualOverride ? "yes" : "no",
      ];
    });
  const header = ["Date", "Employee", "Pod", "Status", "Covers", "Edited by hand"];
  return [header, ...rows].map((r) => r.map(csvField).join(",")).join("\r\n") + "\r\n";
}
