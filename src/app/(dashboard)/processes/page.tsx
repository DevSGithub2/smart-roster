// [FRONTEND · page]
// What: URL /processes: the process catalogue (CS, ACC, RET, NDR, plus custom ones).
// Why:  The manager changes data from the UI, never by editing code (A5, S4). Covers R1, S4 (new
//       processes without code changes). The page itself only sets the title; the table and forms
//       come from components/admin.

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
