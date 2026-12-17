import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/AdminPage";
import { PodsSection } from "@/components/admin/sections/TeamSections";

export const metadata: Metadata = { title: "Pods" };

export default function Page(): React.ReactElement {
  return (
    <AdminPage title="Pods" description="Operational pods and their pod leads.">
      <PodsSection />
    </AdminPage>
  );
}
