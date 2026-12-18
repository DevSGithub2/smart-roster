// [FRONTEND · client component (runs in the browser)]
// What: Form to set what one person does on one day (work on which brand-processes, weekly off,
//       leave…). Sends it to the server and shows the impact.
// Why:  E7 / R7: every manual edit is re-validated, and the manager sees what it fixed and what it
//       broke.

"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { editCellAction } from "@/features/roster/actions";
import { STATUS_TEXT } from "@/lib/roster/buildRosterView";
import { formatDay } from "@/lib/scheduler/dates";
import type { EntryStatus, ISODate } from "@/lib/scheduler/types";
import type { EditOptions } from "./GridEditor";
import { showImpact } from "./impactText";

export type EditTarget = {
  employeeId: string;
  name: string;
  date: ISODate;
  status: EntryStatus;
  brandProcessIds: string[];
};

const STATUSES = Object.keys(STATUS_TEXT) as EntryStatus[];

/** Set what one person does on one day; the server re-validates and reports the impact. */
export function CellEditForm({
  target,
  options,
  onDone,
}: {
  target: EditTarget;
  options: EditOptions;
  onDone: () => void;
}): React.ReactElement {
  // Labels of the active brand-processes (options lists only active ones).
  const label = new Map(options.brandProcesses.map((bp) => [bp.id, bp.label]));

  // Form state: the chosen status and the ticked brand-processes, starting from the cell's current
  // values. A brand-process paused since the roster was made has no label, so it is left out rather
  // than shown as a blank tick box.
  const [status, setStatus] = useState<EntryStatus>(target.status);
  const [picked, setPicked] = useState<string[]>(() =>
    target.brandProcessIds.filter((id) => label.has(id)),
  );
  const [pending, start] = useTransition();

  // Which brand-processes get a tick box: the person's own assignments plus anything already
  // ticked (active ones only). Everything else is in the "Also cover…" dropdown.
  const mine = options.assigned[target.employeeId] ?? [];
  const shown = [...new Set([...mine, ...picked])].filter((id) => label.has(id));
  const others = options.brandProcesses.filter((bp) => !shown.includes(bp.id));
  const toggle = (id: string): void =>
    setPicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : [...now, id]));

  // Send the edit to the server. On success showImpact shows the toast and the panel closes.
  const save = (): void =>
    start(async () => {
      const result = await editCellAction({
        month: options.month,
        rosterVersion: options.rosterVersion,
        employeeId: target.employeeId,
        date: target.date,
        status,
        brandProcessIds: status === "WORK" ? picked : [],
      });
      if (showImpact(result, `${target.name} · ${formatDay(target.date)} updated`)) onDone();
    });

  return (
    <div className="flex flex-col gap-5">
      <p className="text-muted-foreground text-sm">{formatDay(target.date)}</p>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Status</legend>
        <div className="grid grid-cols-2 gap-2">
          {STATUSES.map((s) => (
            <label
              key={s}
              className="has-checked:border-primary has-checked:bg-primary/5 flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"
            >
              <input
                type="radio"
                name="status"
                value={s}
                checked={status === s}
                onChange={() => setStatus(s)}
              />
              {STATUS_TEXT[s].long}
            </label>
          ))}
        </div>
      </fieldset>

      {/* The "Covers" section only makes sense on a working day. */}
      {status === "WORK" && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">Covers</legend>
          {shown.length === 0 && (
            <p className="text-muted-foreground text-sm">On duty, free to cover gaps.</p>
          )}
          {shown.map((id) => (
            <label key={id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={picked.includes(id)}
                onChange={() => toggle(id)}
                className="size-4"
              />
              {label.get(id) ?? "Removed brand-process"}
              {!mine.includes(id) && (
                <span className="text-muted-foreground text-xs">(not assigned)</span>
              )}
            </label>
          ))}
          {/* Picking from this dropdown ticks that brand-process, even one the person isn't
              assigned to. */}
          <select
            aria-label="Also cover another brand-process"
            value=""
            onChange={(e) => e.target.value && toggle(e.target.value)}
            className="border-input bg-background mt-1 h-9 rounded-lg border px-2.5 text-sm"
          >
            <option value="">Also cover…</option>
            {others.map((bp) => (
              <option key={bp.id} value={bp.id}>
                {bp.label}
              </option>
            ))}
          </select>
        </fieldset>
      )}

      <Button onClick={save} disabled={pending}>
        {pending ? "Checking…" : "Save and re-check"}
      </Button>
    </div>
  );
}
