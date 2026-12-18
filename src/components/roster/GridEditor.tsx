// [FRONTEND · client component (runs in the browser)]
// What: Makes grid cells clickable and opens the edit form for the clicked person and day. When the
//       page was opened from a fix link, it also scrolls to the highlighted day and can open that
//       person's cell straight away.
// Why:  E7: the manager edits the roster by clicking a cell. Clicks and scrolling need the browser.

"use client";

import { useEffect, useRef, useState } from "react";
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

/** A day to bring into view, and optionally the person whose cell on it to open for editing. */
export type GridFocus = { date: string; employeeId: string | null };

// Reads a cell button (and its row) into what the edit form needs.
function targetOf(cell: HTMLButtonElement, row: HTMLTableRowElement): EditTarget {
  return {
    employeeId: row.dataset.emp ?? "",
    name: row.dataset.name ?? "",
    date: cell.dataset.date ?? "",
    status: (cell.dataset.status ?? "WORK") as EntryStatus,
    brandProcessIds: cell.dataset.bps ? cell.dataset.bps.split(",") : [],
  };
}

/**
 * Makes the server-rendered grid editable (E7): one click handler for the whole table reads the
 * clicked cell's data-* attributes and opens the edit panel. No JavaScript per cell.
 */
export function GridEditor({
  options,
  focus = null,
  children,
}: {
  options: EditOptions;
  focus?: GridFocus | null;
  children: React.ReactNode;
}): React.ReactElement {
  // The cell being edited, or null while the panel is closed.
  const [target, setTarget] = useState<EditTarget | null>(null);
  const box = useRef<HTMLDivElement>(null);

  // Arrived from a fix link: scroll the highlighted day's column into the middle of the grid, and
  // open the named person's cell on it. Runs again when the link points somewhere else.
  const focusDate = focus?.date;
  const focusEmployee = focus?.employeeId;
  useEffect(() => {
    if (!focusDate || !box.current) return;
    const header = box.current.querySelector(`th[data-day="${focusDate}"]`);
    header?.scrollIntoView({ block: "nearest", inline: "center" });
    if (!focusEmployee) return;
    const row = box.current.querySelector<HTMLTableRowElement>(`tr[data-emp="${focusEmployee}"]`);
    const cell = row?.querySelector<HTMLButtonElement>(`button[data-date="${focusDate}"]`);
    if (row && cell) {
      cell.scrollIntoView({ block: "center", inline: "center" });
      setTarget(targetOf(cell, row));
    }
  }, [focusDate, focusEmployee]);

  // Runs for any click inside the grid. closest() walks up from the clicked element to the cell
  // button and its row; clicks elsewhere (names, links) are ignored.
  const open = (event: React.MouseEvent): void => {
    const cell = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-date]");
    const row = cell?.closest<HTMLTableRowElement>("tr[data-emp]");
    if (!cell || !row) return;
    setTarget(targetOf(cell, row));
  };

  return (
    <div onClick={open} ref={box}>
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
