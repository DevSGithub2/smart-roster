import type { Metadata } from "next";
import { RosterPage } from "@/components/roster/RosterPage";

export const metadata: Metadata = { title: "Roster" };

export default function Page({ searchParams }: PageProps<"/roster">): React.ReactElement {
  return <RosterPage scope={Promise.resolve({ kind: "company" })} searchParams={searchParams} />;
}
