// [FRONTEND · page]
// What: URL /employees: add, edit and remove employees (pod, role, weekly-off pattern, capacity).
// Why:  The manager changes data from the UI, never by editing code (A5, S4). Covers R1, A1, B6.
//       The page itself only sets the title; the table and forms come from components/admin.

import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/AdminPage";
import { EmployeesSection } from "@/components/admin/sections/TeamSections";

export const metadata: Metadata = { title: "Employees" };

export default function Page(): React.ReactElement {
  return (
    <AdminPage
      title="Employees"
      description="Everyone who can be rostered, their pod, role, weekly-off pattern and daily capacity."
    >
      <EmployeesSection />
    </AdminPage>
  );
}
