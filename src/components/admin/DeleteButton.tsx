// [FRONTEND · client component (runs in the browser)]
// What: Remove button with an 'Are you sure?' dialog.
// Why:  Deleting is hard to undo, so it needs confirmation; the database refuses if other records
//       still depend on the row.

"use client";

import { Trash2 } from "lucide-react";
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
import type { FormState } from "@/features/admin/fields";

/** Delete with a confirmation; the database refuses if something still depends on the row. */
export function DeleteButton({
  label,
  action,
}: {
  label: string;
  action: () => Promise<FormState>;
}): React.ReactElement {
  const [pending, start] = useTransition();
  // Called by the dialog's Remove button: run the server action, then show its answer as a toast.
  const remove = (): void =>
    start(async () => {
      const result = await action();
      if (result?.ok) toast.success(result.message);
      else toast.error(result?.message ?? "Could not remove it.");
    });

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button size="icon-sm" variant="ghost" aria-label={`Remove ${label}`} disabled={pending}>
          <Trash2 />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove {label}?</AlertDialogTitle>
          <AlertDialogDescription>
            The roster is re-checked afterwards, so any coverage this causes to drop shows up as a
            conflict.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={remove}>
            Remove
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
