import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/AdminPage";
import { RuleSections } from "@/components/admin/sections/RuleSections";

export const metadata: Metadata = { title: "Coverage rules" };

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
