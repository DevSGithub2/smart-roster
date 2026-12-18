// [FRONTEND · client component (runs in the browser)]
// What: 'Apply suggestion': one click puts a suggested person on a coverage gap, then shows the
//       impact.
// Why:  F1: the system suggests a resolution, and the manager decides with one click.

"use client";

import { UserCheck } from "lucide-react";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { assignCoverAction } from "@/features/roster/actions";
import type { MonthKey } from "@/lib/month";
import type { ISODate } from "@/lib/scheduler/types";
import { showImpact } from "./impactText";

type Props = {
  month: MonthKey;
  /** The roster version the page was drawn from, so a stale page is refused (not overwritten). */
  rosterVersion: number;
  employeeId: string;
  name: string;
  date: ISODate;
  brandProcessId: string;
  brandProcess: string;
};

/** "Apply suggestion" (F1): the suggested person covers the gap; the roster is re-checked. */
export function AssignCoverButton({ name, brandProcess, ...input }: Props): React.ReactElement {
  // useTransition gives `pending` while the server works, to disable the button and show
  // "Assigning…".
  const [pending, start] = useTransition();
  const assign = (): void =>
    start(async () => {
      showImpact(await assignCoverAction(input), `${name} now covers ${brandProcess}`);
    });

  return (
    <Button
      size="xs"
      variant="outline"
      onClick={assign}
      disabled={pending}
      aria-label={`Assign ${name} to ${brandProcess}`}
    >
      <UserCheck />
      {pending ? "Assigning…" : "Assign"}
    </Button>
  );
}
