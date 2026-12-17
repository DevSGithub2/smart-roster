import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/AdminPage";
import { ProcessesSection } from "@/components/admin/sections/TeamSections";

export const metadata: Metadata = { title: "Processes" };

export default function Page(): React.ReactElement {
  return (
    <AdminPage title="Processes" description="The catalogue of processes brands can run.">
      <ProcessesSection />
    </AdminPage>
  );
}
