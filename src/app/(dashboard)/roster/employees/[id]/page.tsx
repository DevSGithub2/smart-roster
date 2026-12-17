import type { Metadata } from "next";
import { RosterPage } from "@/components/roster/RosterPage";

export const metadata: Metadata = { title: "Employee roster" };

export default function Page({
  params,
  searchParams,
}: PageProps<"/roster/employees/[id]">): React.ReactElement {
  return (
    <RosterPage
      scope={params.then(({ id }) => ({ kind: "employee", id: decodeURIComponent(id) }))}
      searchParams={searchParams}
    />
  );
}
