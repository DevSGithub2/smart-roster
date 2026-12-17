// [FRONTEND · client component (runs in the browser)]
// What: The Add / Edit button that opens the form in a side panel.
// Why:  Editing without leaving the table.

"use client";

import { Pencil, Plus } from "lucide-react";
import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { Field, FormState, FormValues } from "@/features/admin/fields";
import { EntityForm } from "./EntityForm";

type Props = {
  mode: "add" | "edit";
  noun: string;
  fields: Field[];
  values: FormValues;
  action: (state: FormState, form: FormData) => Promise<FormState>;
};

/** "Add" or "Edit" button that opens the entity form in a side panel. */
export function EntitySheet({ mode, noun, fields, values, action }: Props): React.ReactElement {
  // Whether the side panel is open. `close` is memoised (useCallback) so EntityForm's effect
  // doesn't re-run needlessly.
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const title = mode === "add" ? `Add ${noun}` : `Edit ${noun}`;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      {/* The button that opens the panel: a labelled "Add" button, or a pencil icon for Edit. */}
      <SheetTrigger asChild>
        {mode === "add" ? (
          <Button size="sm">
            <Plus />
            {title}
          </Button>
        ) : (
          <Button size="icon-sm" variant="ghost" aria-label={title}>
            <Pencil />
          </Button>
        )}
      </SheetTrigger>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>
            Saving re-checks the roster straight away; regenerate to re-plan around the change.
          </SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-6">
          {/* Mounted only while open, so the form always starts from the current values. */}
          {open && (
            <EntityForm
              fields={fields}
              values={values}
              action={action}
              submitLabel={mode === "add" ? "Add" : "Save"}
              onSaved={close}
            />
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
