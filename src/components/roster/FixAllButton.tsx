// [FRONTEND · client component (runs in the browser)]
// What: "Fix all" on the Overview: shows the engine's plan for every open red error (who covers
//       which gap, who gets which day off), and saves it only when the manager presses Apply.
//       Errors that no fix can clear are listed too, for the manager.
// Why:  PDF §3C/§3D: resolve automatically what can be resolved, flag the rest, and keep the human
//       in control: nothing changes until the plan has been read and confirmed.

"use client";

import { Wand2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { fixAllAction, previewFixAllAction } from "@/features/roster/actions";
import type { MonthKey } from "@/lib/month";
import type { FixAllPreview } from "@/server/services/fixAllService";

const count = (n: number, noun: string): string => `${n} ${noun}${n === 1 ? "" : "s"}`;

export function FixAllButton({ month }: { month: MonthKey }): React.ReactElement {
  const [plan, setPlan] = useState<FixAllPreview | null>(null);
  const [pending, startTransition] = useTransition();

  // Step 1: ask the server for the plan (nothing is saved) and show it.
  const preview = (): void =>
    startTransition(async () => {
      const result = await previewFixAllAction(month);
      if (!result.ok) toast.error(result.error);
      else setPlan(result.data);
    });

  // Step 2: the manager confirmed. The server makes the plan again from today's data and saves it.
  const apply = (version: number): void =>
    startTransition(async () => {
      const result = await fixAllAction({ month, rosterVersion: version });
      setPlan(null);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      const { fixed, left, cells, errors, warnings } = result.data;
      const detail = `${count(cells, "cell")} changed as hand edits · now ${count(errors, "error")}, ${count(warnings, "note")}`;
      if (left > 0)
        toast.warning(`Fixed ${fixed}; ${count(left, "error")} left for you`, {
          description: detail,
        });
      else toast.success(`Fixed all ${count(fixed, "error")}`, { description: detail });
    });

  const fixable = plan ? plan.steps.length : 0;
  return (
    <>
      <Button size="sm" onClick={preview} disabled={pending} className="w-fit">
        <Wand2 aria-hidden />
        {pending ? "Working…" : "Fix all"}
      </Button>

      <AlertDialog open={plan !== null} onOpenChange={(open) => !open && setPlan(null)}>
        <AlertDialogContent className="max-h-[85vh] overflow-y-auto data-[size=default]:max-w-[calc(100%-2rem)] data-[size=default]:sm:max-w-xl">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {fixable > 0
                ? fixable === plan?.errorsBefore
                  ? `Fix all ${count(fixable, "error")}?`
                  : `Fix ${fixable} of ${count(plan?.errorsBefore ?? 0, "error")}?`
                : "Nothing can be fixed automatically"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {fixable > 0
                ? "Each change is the engine's top-ranked fix, re-checked before the next one: it clears its error and creates no new one. They are saved as hand edits (kept if you Generate again), and the roster stays a draft until you Publish."
                : "No fix clears these errors without creating another. Use each error's How to fix instead."}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {plan && fixable > 0 && (
            <ol className="flex flex-col gap-2 text-sm">
              {plan.steps.map((s, i) => (
                <li key={i} className="rounded-lg border px-3 py-2">
                  <p className="font-medium">
                    {s.day}: {s.change}
                  </p>
                  <p className="text-muted-foreground text-xs">Fixes: {s.fixes}</p>
                </li>
              ))}
            </ol>
          )}
          {plan && plan.remaining.length > 0 && (
            <div className="text-sm">
              <p className="font-medium text-red-700 dark:text-red-400">
                Left for you ({plan.remaining.length}):
              </p>
              <ul className="text-muted-foreground mt-1 list-disc pl-5 text-xs">
                {plan.remaining.map((r, i) => (
                  <li key={i}>
                    {r.day}: {r.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            {plan && fixable > 0 && (
              <AlertDialogAction onClick={() => apply(plan.rosterVersion)} disabled={pending}>
                Apply {fixable} {fixable === 1 ? "fix" : "fixes"}
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
