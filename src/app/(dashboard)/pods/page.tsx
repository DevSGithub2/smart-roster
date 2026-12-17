// [FRONTEND · page]
// What: URL /pods: pods and their pod lead.
// Why:  The manager changes data from the UI, never by editing code (A5, S4). Covers R1, A3. The
//       page itself only sets the title; the table and forms come from components/admin.

import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/AdminPage";
import { PodsSection } from "@/components/admin/sections/TeamSections";

// The browser tab title for this page.
export const metadata: Metadata = { title: "Pods" };

// The page itself only sets the title and description. AdminPage adds the frame and a loading
// skeleton; the section component loads the rows from the database and draws the table.
export default function Page(): React.ReactElement {
  return (
    <AdminPage title="Pods" description="Operational pods and their pod leads.">
      <PodsSection />
    </AdminPage>
  );
}
