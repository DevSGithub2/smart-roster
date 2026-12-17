// [FRONTEND · page]
// What: URL /roster/processes/[id]: the roster of one process. Passes the process id to the shared
//       RosterPage.
// Why:  Requirement E4. All five roster views share one component, so they always look and behave
//       the same; this file only says WHICH process to show.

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
