import type { Metadata } from "next";
import { RosterPage } from "@/components/roster/RosterPage";

export const metadata: Metadata = { title: "Process roster" };

export default function Page({
  params,
  searchParams,
}: PageProps<"/roster/processes/[id]">): React.ReactElement {
  return (
    <RosterPage
      scope={params.then(({ id }) => ({ kind: "process", id: decodeURIComponent(id) }))}
      searchParams={searchParams}
    />
  );
}
