// [FRONTEND · page]
// What: URL /leaves: planned/sick leave, comp-offs and one-off unavailable days.
// Why:  The manager changes data from the UI, never by editing code (A5, S4). Covers R3, and it
//       drives the change scenarios F1–F3 (adding a leave re-checks the roster). The page itself
//       only sets the title; the table and forms come from components/admin.

import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/AdminPage";
import { DaysOffGuide } from "@/components/admin/DaysOffGuide";
import { TimeOffSections } from "@/components/admin/sections/TimeOffSections";

// The browser tab title for this page.
export const metadata: Metadata = { title: "Leaves & comp-offs" };

// The page itself only sets the title and description. AdminPage adds the frame and a loading
// skeleton; the section component loads the rows from the database and draws the table. The
// days-off guide on top says which kind of day off to use and where it is entered.
export default function Page(): React.ReactElement {
  return (
    <AdminPage
      title="Leaves & comp-offs"
      description="One person's time off: planned and sick leave, comp-offs and one-off unavailable days."
      intro={<DaysOffGuide />}
    >
      <TimeOffSections />
    </AdminPage>
  );
}
