// [FRONTEND · client component (runs in the browser)]
// What: The "Give day off" button: one click gives the person that day off and puts the engine's
//       chosen people on their work, then shows what changed.
// Why:  The one-click fix for "too many days in a row" and "weekly off missing", in the same way
//       "Assign" fixes a coverage gap (C5, D8: every error comes with a way to fix it).

"use client";

import { CalendarCheck } from "lucide-react";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { giveDayOffAction } from "@/features/roster/actions";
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
  dayLabel: string;
};

/** Gives `name` the day off on `date`, with cover; the roster is re-checked and the toast says how. */
export function GiveDayOffButton({ name, dayLabel, ...input }: Props): React.ReactElement {
  // useTransition gives `pending` while the server works, to disable the button meanwhile.
  const [pending, start] = useTransition();
  const give = (): void =>
    start(async () => {
      showImpact(await giveDayOffAction(input), `${name} now has ${dayLabel} off`);
    });

  return (
    <Button
      size="xs"
      variant="outline"
      onClick={give}
      disabled={pending}
      aria-label={`Give ${name} ${dayLabel} off`}
    >
      <CalendarCheck />
      {pending ? "Saving…" : "Give day off"}
    </Button>
  );
}
