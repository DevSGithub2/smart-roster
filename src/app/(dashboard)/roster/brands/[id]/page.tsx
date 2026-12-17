// [FRONTEND · page]
// What: URL /roster/brands/[id]: the roster of one brand. Passes the brand id to the shared
//       RosterPage.
// Why:  Requirement E3 (with a daily coverage row per brand-process). All five roster views share
//       one component, so they always look and behave the same; this file only says WHICH brand to
//       show.

import type { Metadata } from "next";
import { RosterPage } from "@/components/roster/RosterPage";

// The browser tab title for this page.
export const metadata: Metadata = { title: "Brand roster" };

// Next.js passes the URL parts as Promises: `params` holds the [id] from the URL, `searchParams`
// holds ?month=. They are passed on unawaited, so the page frame shows at once and
// RosterViewContent waits for them inside Suspense.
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
