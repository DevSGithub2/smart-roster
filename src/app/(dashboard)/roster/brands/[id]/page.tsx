import type { Metadata } from "next";
import { RosterPage } from "@/components/roster/RosterPage";

export const metadata: Metadata = { title: "Brand roster" };

export default function Page({
  params,
  searchParams,
}: PageProps<"/roster/brands/[id]">): React.ReactElement {
  return (
    <RosterPage
      scope={params.then(({ id }) => ({ kind: "brand", id: decodeURIComponent(id) }))}
      searchParams={searchParams}
    />
  );
}
