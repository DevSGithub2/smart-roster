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
  employeeId: string;
  name: string;
  date: ISODate;
  brandProcessId: string;
  brandProcess: string;
};

/** "Apply suggestion" (F1): the suggested person covers the gap; the roster is re-checked. */
export function AssignCoverButton({ name, brandProcess, ...input }: Props): React.ReactElement {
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
