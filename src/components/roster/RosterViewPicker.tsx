// [FRONTEND · client component (runs in the browser)]
// What: Dropdowns to switch between the company, pod, brand, process and employee views.
// Why:  E1–E5: quick switching between views while keeping the selected month.

"use client";

import { useRouter } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { rosterHref } from "@/lib/roster/links";
import type { RosterScope } from "@/lib/roster/types";
import type { MonthKey } from "@/lib/month";

type Kind = RosterScope["kind"];
export type PickerOptions = Record<Exclude<Kind, "company">, { id: string; name: string }[]>;

// The five views offered in the first dropdown.
const KINDS: { kind: Kind; label: string }[] = [
  { kind: "company", label: "Company" },
  { kind: "pod", label: "Pod" },
  { kind: "brand", label: "Brand" },
  { kind: "process", label: "Process" },
  { kind: "employee", label: "Employee" },
];

// How each list opens: below its box, left edges lined up, at least as wide as the box, with a
// little padding round the items and a cap on height (the employee list has 30+ names, so it
// scrolls). The default ("item-aligned") drew the list on top of the box, a few pixels off.
const BELOW = {
  position: "popper",
  align: "start",
  // The padding goes on the inner viewport (already exactly the box's width), so the list doesn't
  // stick out past the box's right edge. It closes at once, without a fade-out: picking an option
  // changes page, and Next.js keeps the old page (with its just-closed list) hidden for the Back
  // button. With a fade-out, pressing Back would replay it and flash the old list for a moment.
  className:
    "max-h-[min(20rem,var(--radix-select-content-available-height))] [&_[data-radix-select-viewport]]:p-1 data-closed:animate-none",
} as const;

/** Switch between the five roster views (E1–E5) without losing the selected month. */
export function RosterViewPicker({
  scope,
  options,
  month,
}: {
  scope: RosterScope;
  options: PickerOptions;
  month: MonthKey;
}): React.ReactElement {
  const router = useRouter();
  // Navigate to another view's URL, keeping the month.
  const go = (next: RosterScope): void => router.push(rosterHref(next, month));

  // Switching the kind (e.g. to Brand) opens the first item of that kind.
  const changeKind = (kind: Kind): void => {
    if (kind === "company") return go({ kind });
    const first = options[kind][0];
    if (first) go({ kind, id: first.id });
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={scope.kind} onValueChange={(v) => changeKind(v as Kind)}>
        <SelectTrigger className="w-36" aria-label="Roster view">
          <SelectValue />
        </SelectTrigger>
        <SelectContent {...BELOW}>
          {KINDS.map((k) => (
            <SelectItem key={k.kind} value={k.kind}>
              {k.label} view
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {/* Second dropdown: which pod, brand, process or employee. The company view doesn't need
          one. */}
      {scope.kind !== "company" && (
        <Select value={scope.id} onValueChange={(id) => go({ kind: scope.kind, id })}>
          <SelectTrigger className="w-56" aria-label={`Choose ${scope.kind}`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent {...BELOW}>
            {options[scope.kind].map((o) => (
              <SelectItem key={o.id} value={o.id}>
                {o.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
