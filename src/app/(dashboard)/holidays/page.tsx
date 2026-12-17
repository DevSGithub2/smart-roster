// [FRONTEND · page]
// What: URL /holidays: public holidays.
// Why:  The manager changes data from the UI, never by editing code (A5, S4). Covers R3, B1–B3
//       (calendars treat holidays differently). The page itself only sets the title; the table and
//       forms come from components/admin.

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
