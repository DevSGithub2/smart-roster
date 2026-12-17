// [FRONTEND · client component (runs in the browser)]
// What: The Generate · Validate · Publish buttons. Each has a hover tip, calls a server action and
//       shows the result in a toast that says what changed and what to do next; Publish asks for
//       confirmation if errors are still open.
// Why:  C1, R4, R6. 'Never silently publish an invalid roster' (CLAUDE.md §8 step 7) is enforced
//       here and again on the server.

"use client";

import { CalendarCog, CheckCircle2, Loader2, Send, type LucideIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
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
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  generateRosterAction,
  publishRosterAction,
  validateRosterAction,
} from "@/features/roster/actions";
import { formatMonth, parseMonth } from "@/lib/month";
import { describeRun, issues } from "./rosterActionText";

type Action = "generate" | "validate" | "publish";

/** Generate · Validate · Publish for the month in the URL. The pages refresh themselves afterwards. */
export function RosterActions(): React.ReactElement {
  // The month comes from the URL. `running` = which button shows a spinner; `isPending` disables
  // all three while any one runs.
  const month = parseMonth(useSearchParams().get("month"));
  const [running, setRunning] = useState<Action | null>(null);
  const [isPending, startTransition] = useTransition();
  /** Open errors the manager must confirm before publishing; null = no dialog. */
  const [errorsToConfirm, setErrorsToConfirm] = useState<number | null>(null);

  // Run a button's work inside a transition, remembering which button it was.
  const start = (action: Action, work: () => Promise<void>): void => {
    setRunning(action);
    startTransition(async () => {
      await work();
      setRunning(null);
    });
  };

  // Generate: call the server action, then show a toast with the coverage and conflict counts, and
  // remind the manager that this is only a draft.
  const generate = (): void =>
    start("generate", async () => {
      const result = await generateRosterAction(month);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      const { wasPublished, errors } = result.data;
      const next =
        errors > 0
          ? "Saved as a draft. Fix the red errors on the Overview, then Publish."
          : "Saved as a draft. No errors: press Publish to make it official.";
      toast.success(`Draft roster for ${formatMonth(month)} generated`, {
        description: `${describeRun(result.data)}. ${next}${wasPublished ? " (It was published before; it is a draft again until you publish.)" : ""}`,
      });
    });

  // Validate: re-check the saved roster and say what changed since the last check. Nobody is moved.
  const validate = (): void =>
    start("validate", async () => {
      const result = await validateRosterAction(month);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      const { newConflicts, resolvedConflicts } = result.data;
      const changes =
        newConflicts + resolvedConflicts === 0
          ? "No change since the last check"
          : `${newConflicts} new, ${resolvedConflicts} resolved since the last check`;
      toast.info("Roster re-checked", {
        description: `${changes} · ${describeRun(result.data)}. Nobody was moved; only the conflict list was refreshed.`,
      });
    });

  // Publish: first without confirmation. If the server answers "needs_confirmation", open the
  // dialog; "Publish anyway" calls this again with confirmErrors = true.
  const publish = (confirmErrors: boolean): void =>
    start("publish", async () => {
      const result = await publishRosterAction({ month, confirmErrors });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      const outcome = result.data;
      if (outcome.status === "needs_confirmation") {
        setErrorsToConfirm(outcome.errors);
        return;
      }
      // Say what Publish changed (the status, and comp-offs for holiday work) and how to share it,
      // because nothing is sent to anyone.
      const credited =
        outcome.compOffs > 0
          ? `${outcome.compOffs} ${outcome.compOffs === 1 ? "person earned a comp-off" : "people earned a comp-off"} for working a public holiday (see Leaves & comp-offs). `
          : "";
      const share = "Nothing is emailed: share it with Export CSV on the Roster page.";
      if (outcome.errors > 0) {
        toast.warning(`Published with ${issues(outcome.errors, "open error")}`, {
          description: `It is the official roster, marked as having errors. ${credited}${share}`,
        });
      } else {
        toast.success(`Roster for ${formatMonth(month)} published`, {
          description: `This is now the official roster. ${credited}${share}`,
        });
      }
    });

  // The three buttons as data, so the JSX below draws them all the same way. `tip` is the hover
  // text: what the button does and what it changes.
  const buttons: {
    action: Action;
    label: string;
    icon: LucideIcon;
    tip: string;
    onClick: () => void;
  }[] = [
    {
      action: "generate",
      label: "Generate",
      icon: CalendarCog,
      tip: "Build the whole month's roster automatically and save it as a draft. Cells you edited by hand are kept.",
      onClick: generate,
    },
    {
      action: "validate",
      label: "Validate",
      icon: CheckCircle2,
      tip: "Re-check the saved roster against the latest leaves and rules. Nobody is moved.",
      onClick: validate,
    },
    {
      action: "publish",
      label: "Publish",
      icon: Send,
      tip: "Mark this roster as the official version. Nothing is emailed.",
      onClick: () => publish(false),
    },
  ];

  return (
    <div className="flex items-center gap-1 sm:gap-2">
      {/* Each button sits inside a Tooltip: hovering or focusing it shows the `tip` text. */}
      {buttons.map(({ action, label, icon: Icon, tip, onClick }) => (
        <Tooltip key={action}>
          <TooltipTrigger asChild>
            <Button
              variant={action === "generate" ? "default" : "outline"}
              size="sm"
              onClick={onClick}
              disabled={isPending}
              aria-label={`${label} roster for ${formatMonth(month)}`}
            >
              {running === action ? <Loader2 className="animate-spin" /> : <Icon />}
              <span className="hidden sm:inline">{label}</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent className="max-w-64">{tip}</TooltipContent>
        </Tooltip>
      ))}

      {/* The confirmation dialog. It is open while errorsToConfirm holds a number. */}
      <AlertDialog
        open={errorsToConfirm !== null}
        onOpenChange={(open) => !open && setErrorsToConfirm(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Publish with {issues(errorsToConfirm ?? 0, "open error")}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Some required coverage or hard rules are still not met for {formatMonth(month)}. The
              roster will be marked as published with errors. Review the conflict list on the
              Overview first if you can.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Review first</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => publish(true)}>
              Publish anyway
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** Shown while the URL is not available yet (prerender). */
export function RosterActionsFallback(): React.ReactElement {
  return <div className="bg-muted h-8 w-60 animate-pulse rounded-lg" aria-hidden />;
}
