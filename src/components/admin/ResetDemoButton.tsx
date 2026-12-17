// [FRONTEND · client component (runs in the browser)]
// What: 'Reset demo data': puts the sample data back and regenerates the demo month.
// Why:  The app is a public demo with no login (P1): anyone can test it, and this restores a clean
//       state.

"use client";

import { RotateCcw } from "lucide-react";
import { useTransition } from "react";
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
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { resetDemoAction } from "@/features/admin/actions";

/** Public demo helper (ASSUMPTIONS P1): put the sample data back after testers change it. */
export function ResetDemoButton(): React.ReactElement {
  const [pending, start] = useTransition();
  // Called after the manager confirms in the dialog.
  const reset = (): void =>
    start(async () => {
      const result = await resetDemoAction();
      if (result?.ok) toast.success(result.message);
      else toast.error(result?.message ?? "Could not reset the demo data.");
    });

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="sm" disabled={pending}>
          <RotateCcw className={pending ? "animate-spin" : undefined} />
          {pending ? "Resetting…" : "Reset demo data"}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Reset all demo data?</AlertDialogTitle>
          <AlertDialogDescription>
            Every change (employees, rules, leaves, rosters) is replaced by the original sample
            data, and the January 2027 draft is generated again.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={reset}>Reset</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
