// [FRONTEND · page]
// What: URL /rules: when each brand-process needs cover (calendar rule, min staff, day rules) and
//       who is assigned to it.
// Why:  The manager changes data from the UI, never by editing code (A5, S4). Covers R2, B1–B5, A2,
//       A4. This is the brand side of B7 (operating calendar). The page itself only sets the title;
//       the table and forms come from components/admin.

import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/AdminPage";
import { RuleSections } from "@/components/admin/sections/RuleSections";

// The browser tab title for this page.
export const metadata: Metadata = { title: "Coverage rules" };

// The page itself only sets the title and description. AdminPage adds the frame and a loading
// skeleton; the section component loads the rows from the database and draws the table.
export default function Page(): React.ReactElement {
  return (
    <AdminPage
      title="Coverage rules"
      description="When each brand-process needs people, how many, and who is assigned."
    >
      <RuleSections />
    </AdminPage>
  );
}
