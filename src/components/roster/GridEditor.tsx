// [FRONTEND · client component (runs in the browser)]
// What: Makes grid cells clickable and opens the edit form for the clicked person and day.
// Why:  E7: the manager edits the roster by clicking a cell. Clicks need the browser.

"use client";

import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { MonthKey } from "@/lib/month";
import type { EntryStatus } from "@/lib/scheduler/types";
import { CellEditForm, type EditTarget } from "./CellEditForm";

export type EditOptions = {
  month: MonthKey;
  /** The roster version this page was drawn from; the server refuses an edit if it has moved on. */
  rosterVersion: number;
  /** Every active brand-process, for "also cover…". */
  brandProcesses: { id: string; label: string }[];
  /** employeeId -> brand-process ids they are assigned to. */
  assigned: Record<string, string[]>;
};

/**
 * Makes the server-rendered grid editable (E7): one click handler for the whole table reads the
 * clicked cell's data-* attributes and opens the edit panel. No JavaScript per cell.
 */
export function GridEditor({
  options,
  children,
}: {
  options: EditOptions;
  children: React.ReactNode;
}): React.ReactElement {
  // The cell being edited, or null while the panel is closed.
  const [target, setTarget] = useState<EditTarget | null>(null);

  // Runs for any click inside the grid. closest() walks up from the clicked element to the cell
  // button and its row; clicks elsewhere (names, links) are ignored.
  const open = (event: React.MouseEvent): void => {
    const cell = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-date]");
    const row = cell?.closest<HTMLTableRowElement>("tr[data-emp]");
    if (!cell || !row) return;
    setTarget({
      employeeId: row.dataset.emp ?? "",
      name: row.dataset.name ?? "",
      date: cell.dataset.date ?? "",
      status: (cell.dataset.status ?? "WORK") as EntryStatus,
      brandProcessIds: cell.dataset.bps ? cell.dataset.bps.split(",") : [],
    });
  };

  return (
    <div onClick={open}>
      {children}
      {/* The side panel. key= makes React build a fresh form for every cell, so earlier choices
          never carry over. */}
      <Sheet open={target !== null} onOpenChange={(isOpen) => !isOpen && setTarget(null)}>
        <SheetContent className="overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Edit {target?.name}</SheetTitle>
            <SheetDescription>
              The change is validated straight away and kept if you regenerate.
            </SheetDescription>
          </SheetHeader>
          <div className="px-4 pb-6">
            {target && (
              <CellEditForm
                key={`${target.employeeId}${target.date}`}
                target={target}
                options={options}
                onDone={() => setTarget(null)}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
