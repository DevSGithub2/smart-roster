// [FRONTEND · server component]
// What: The tables for leaves, comp-offs, unavailable days and public holidays.
// Why:  R3, F1–F3: time off is entered here and the roster is re-checked against it.

import { Badge } from "@/components/ui/badge";
import { humanize } from "@/lib/labels";
import { formatMonth } from "@/lib/month";
import type { FilterSpec } from "@/lib/tableFilter";
import type { Tables } from "@/server/db/database.types";
import { listRows } from "@/server/db/admin";
import { loadDirectory } from "@/server/services/adminData";
import { AdminSection } from "../AdminSection";
import { Muted } from "../AdminPage";

// The employee side of availability (R3): leaves, comp-offs, ad-hoc unavailability, holidays.
// Adding any of them re-checks the saved roster at once; the Overview shows the new gaps (F1–F3).

// How each leave status looks in the table.
const STATUS_BADGE: Record<Tables<"leaves">["status"], React.ReactElement> = {
  approved: <Badge className="bg-green-500/15 text-green-800 dark:text-green-300">Approved</Badge>,
  pending: <Badge variant="outline">Pending</Badge>,
  rejected: (
    <Badge variant="outline" className="line-through">
      Rejected
    </Badge>
  ),
};
// Sort newest first.
const byDateDesc = <T extends { id: string }>(rows: T[], date: (r: T) => string): T[] =>
  [...rows].sort((a, b) => date(b).localeCompare(date(a)) || a.id.localeCompare(b.id));

export async function TimeOffSections(): Promise<React.ReactElement> {
  const [dir, leaves, compOffs, availability] = await Promise.all([
    loadDirectory(),
    listRows("leaves", "start_date"),
    listRows("comp_offs", "earned_on"),
    listRows("availability", "date"),
  ]);
  const employeeOptions = { employee_id: dir.options.employee };
  // The filter dropdown above each table here: pick an employee to see only their days.
  const byEmployee = <T extends { employee_id: string }>(): FilterSpec<T>[] => [
    { name: "employee", all: "All employees", of: (r) => r.employee_id, label: dir.employeeName },
  ];

  return (
    <>
      {/* Leaves, newest first. A new leave defaults to approved. */}
      <AdminSection<Tables<"leaves">>
        entity="leaves"
        noun="leave"
        title="Leaves"
        description="Only approved leave affects the roster. Approving one here immediately shows any coverage it breaks."
        rows={byDateDesc(leaves, (l) => l.start_date)}
        rowLabel={(l) => `${dir.employeeName(l.employee_id)}'s leave from ${l.start_date}`}
        options={employeeOptions}
        filters={byEmployee()}
        newValues={{ type: "planned", status: "approved" }}
        columns={[
          { header: "Employee", cell: (l) => dir.employeeName(l.employee_id) },
          {
            header: "Dates",
            cell: (l) =>
              l.start_date === l.end_date ? l.start_date : `${l.start_date} → ${l.end_date}`,
          },
          { header: "Type", cell: (l) => humanize(l.type) },
          { header: "Status", cell: (l) => STATUS_BADGE[l.status] },
          { header: "Reason", cell: (l) => l.reason ?? <Muted>—</Muted> },
        ]}
      />
      {/* Comp-offs: earned on a holiday; setting "use on" books the day off. */}
      <AdminSection<Tables<"comp_offs">>
        entity="comp_offs"
        noun="comp-off"
        title="Comp-offs"
        description="Earned by working a public holiday (credited when a roster is published). Setting “use on” books the day off."
        rows={byDateDesc(compOffs, (c) => c.earned_on)}
        rowLabel={(c) => `${dir.employeeName(c.employee_id)}'s comp-off`}
        options={employeeOptions}
        filters={byEmployee()}
        columns={[
          { header: "Employee", cell: (c) => dir.employeeName(c.employee_id) },
          { header: "Earned on", cell: (c) => c.earned_on },
          { header: "Used on", cell: (c) => c.used_on ?? <Muted>unused</Muted> },
          { header: "Reason", cell: (c) => c.reason ?? <Muted>—</Muted> },
        ]}
      />
      {/* One-off unavailable days. */}
      <AdminSection<Tables<"availability">>
        entity="availability"
        noun="unavailable day"
        title="Unavailable days"
        description="One-off days someone cannot work (training, outage). Treated like leave."
        rows={byDateDesc(availability, (a) => a.date)}
        rowLabel={(a) => `${dir.employeeName(a.employee_id)} on ${a.date}`}
        options={employeeOptions}
        filters={byEmployee()}
        columns={[
          { header: "Employee", cell: (a) => dir.employeeName(a.employee_id) },
          { header: "Date", cell: (a) => a.date },
          { header: "Reason", cell: (a) => a.note ?? <Muted>—</Muted> },
        ]}
      />
    </>
  );
}

// The public holidays table (it has its own page).
export async function HolidaysSection(): Promise<React.ReactElement> {
  const holidays = await listRows("holidays", "date");
  return (
    <AdminSection<Tables<"holidays">>
      entity="holidays"
      noun="public holiday"
      title="Public holidays"
      description="Each brand-process's calendar decides whether it closes on these days (365-day brands stay open)."
      rows={holidays}
      rowLabel={(h) => h.name}
      // By month ("2027-01" from the date), listed in date order.
      filters={[
        {
          name: "month",
          all: "All months",
          of: (h) => h.date.slice(0, 7),
          label: (month) => formatMonth(month),
          order: "value",
        },
      ]}
      columns={[
        { header: "Date", cell: (h) => h.date },
        { header: "Holiday", cell: (h) => h.name },
      ]}
    />
  );
}
