// [FRONTEND · client component (runs in the browser)]
// What: Dropdowns to switch between the company, pod, brand, process and employee views.
// Why:  E1–E5: quick switching between views while keeping the selected month.

"use client";

import { useRouter } from "next/navigation";
import { LIST_BELOW } from "@/components/layout/listBelow";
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
        <SelectContent {...LIST_BELOW}>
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
          <SelectContent {...LIST_BELOW}>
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
