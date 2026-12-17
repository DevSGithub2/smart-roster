// [FRONTEND · page]
// What: URL /roster: the company-wide roster, every employee on every day of the month.
// Why:  Requirement E1. Uses the shared RosterPage with scope 'company'.

import type { Metadata } from "next";
import { RosterPage } from "@/components/roster/RosterPage";

export const metadata: Metadata = { title: "Roster" };

export default function Page({ searchParams }: PageProps<"/roster">): React.ReactElement {
  return <RosterPage scope={Promise.resolve({ kind: "company" })} searchParams={searchParams} />;
}
