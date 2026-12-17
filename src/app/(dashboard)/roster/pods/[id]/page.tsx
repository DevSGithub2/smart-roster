import type { Metadata } from "next";
import { RosterPage } from "@/components/roster/RosterPage";

export const metadata: Metadata = { title: "Pod roster" };

export default function Page({
  params,
  searchParams,
}: PageProps<"/roster/pods/[id]">): React.ReactElement {
  return (
    <RosterPage
      scope={params.then(({ id }) => ({ kind: "pod", id: decodeURIComponent(id) }))}
      searchParams={searchParams}
    />
  );
}
