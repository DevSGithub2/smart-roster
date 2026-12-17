import type { MonthKey } from "@/lib/month";
import type { RosterScope } from "./types";

const SEGMENT = { pod: "pods", brand: "brands", process: "processes", employee: "employees" };

/** URL of a roster view, keeping the selected month. */
export function rosterHref(scope: RosterScope, month: MonthKey): string {
  const path =
    scope.kind === "company"
      ? "/roster"
      : `/roster/${SEGMENT[scope.kind]}/${encodeURIComponent(scope.id)}`;
  return `${path}?month=${month}`;
}
