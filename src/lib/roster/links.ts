// [SHARED HELPER · pure view builder]
// What: Builds the URL of a roster view, e.g. /roster/brands/<id>?month=2027-01.
// Why:  One place for roster URLs, so links never lose the selected month.

import type { MonthKey } from "@/lib/month";
import type { RosterScope } from "./types";

// The URL folder for each kind of view.
const SEGMENT = { pod: "pods", brand: "brands", process: "processes", employee: "employees" };

/** URL of a roster view, keeping the selected month. */
export function rosterHref(scope: RosterScope, month: MonthKey): string {
  const path =
    scope.kind === "company"
      ? "/roster"
      : `/roster/${SEGMENT[scope.kind]}/${encodeURIComponent(scope.id)}`;
  return `${path}?month=${month}`;
}
