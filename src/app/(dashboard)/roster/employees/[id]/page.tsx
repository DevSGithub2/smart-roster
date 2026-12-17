// [FRONTEND · page]
// What: URL /roster/employees/[id]: the roster of one employee. Passes the employee id to the
//       shared RosterPage.
// Why:  Requirement E5. All five roster views share one component, so they always look and behave
//       the same; this file only says WHICH employee to show.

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
