// [FRONTEND · page]
// What: URL /employees: add, edit and remove employees (pod, role, weekly-off pattern, capacity).
// Why:  The manager changes data from the UI, never by editing code (A5, S4). Covers R1, A1, B6.
//       The page itself only sets the title; the table and forms come from components/admin.

import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/AdminPage";
import { EmployeesSection } from "@/components/admin/sections/TeamSections";

// The browser tab title for this page.
export const metadata: Metadata = { title: "Employees" };

// The page itself only sets the title and description. AdminPage adds the frame and a loading
// skeleton; the section component loads the rows from the database and draws the table.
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
