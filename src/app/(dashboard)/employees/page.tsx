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
