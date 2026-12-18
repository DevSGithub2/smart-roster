// [FRONTEND · page]
// What: URL /holidays: public holidays.
// Why:  The manager changes data from the UI, never by editing code (A5, S4). Covers R3, B1–B3
//       (calendars treat holidays differently). The page itself only sets the title; the table and
//       forms come from components/admin.

import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/AdminPage";
import { DaysOffGuide } from "@/components/admin/DaysOffGuide";
import { HolidaysSection } from "@/components/admin/sections/TimeOffSections";

// The browser tab title for this page.
export const metadata: Metadata = { title: "Holidays" };

// The page itself only sets the title and description. AdminPage adds the frame and a loading
// skeleton; the section component loads the rows from the database and draws the table. The
// days-off guide on top says that a holiday is company-wide and a leave is for one person.
export default function Page(): React.ReactElement {
  return (
    <AdminPage
      title="Holidays"
      description="The company-wide public-holiday calendar. For one person's day off, add a leave."
      intro={<DaysOffGuide />}
    >
      <HolidaysSection />
    </AdminPage>
  );
}
