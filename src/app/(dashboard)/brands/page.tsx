// [FRONTEND · page]
// What: URL /brands: add, edit and remove client brands and their pod.
// Why:  The manager changes data from the UI, never by editing code (A5, S4). Covers R1, A1. The
//       page itself only sets the title; the table and forms come from components/admin.

import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/AdminPage";
import { BrandsSection } from "@/components/admin/sections/TeamSections";

export const metadata: Metadata = { title: "Brands" };

export default function Page(): React.ReactElement {
  return (
    <AdminPage title="Brands" description="Client brands and the pod that serves them.">
      <BrandsSection />
    </AdminPage>
  );
}
