import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/AdminPage";
import { TimeOffSections } from "@/components/admin/sections/TimeOffSections";

export const metadata: Metadata = { title: "Leaves & comp-offs" };

export default function Page(): React.ReactElement {
  return (
    <AdminPage
      title="Leaves & comp-offs"
      description="Planned and sick leave, comp-offs and one-off unavailable days."
    >
      <TimeOffSections />
    </AdminPage>
  );
}
