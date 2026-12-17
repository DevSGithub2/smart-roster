// [FRONTEND · page]
// What: URL /roster: the company-wide roster, every employee on every day of the month.
// Why:  Requirement E1. Uses the shared RosterPage with scope 'company'.

import type { Metadata } from "next";
import { RosterPage } from "@/components/roster/RosterPage";

// The browser tab title for this page.
export const metadata: Metadata = { title: "Roster" };

// Company view (E1). Its scope never changes, so it is wrapped in an already-resolved Promise to
// match the other views.
export default function Page({ searchParams }: PageProps<"/roster">): React.ReactElement {
  return <RosterPage scope={Promise.resolve({ kind: "company" })} searchParams={searchParams} />;
}
