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
