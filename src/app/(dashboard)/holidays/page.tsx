import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/AdminPage";
import { HolidaysSection } from "@/components/admin/sections/TimeOffSections";

export const metadata: Metadata = { title: "Holidays" };

export default function Page(): React.ReactElement {
  return (
    <AdminPage title="Holidays" description="The public-holiday calendar.">
      <HolidaysSection />
    </AdminPage>
  );
}
