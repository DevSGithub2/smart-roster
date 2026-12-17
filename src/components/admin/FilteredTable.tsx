// [FRONTEND · client component (runs in the browser)]
// What: A Manage table with filter dropdowns above it (e.g. "All pods ▾"): picking a choice shows
//       only the matching rows, with "Showing 4 of 67" and a Clear button.
// Why:  Long tables are hard to scan; showing one brand, pod or employee at a time is quicker.
//       Filtering happens in the browser, so it is instant and needs no page reload. The rows
//       themselves are still drawn on the server by AdminSection.

"use client";

import { ListFilter, X } from "lucide-react";
import { Fragment, useState } from "react";
import { LIST_BELOW } from "@/components/layout/listBelow";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ALL, activeChoices, rowMatches, type TableFilter } from "@/lib/tableFilter";

/** One table row drawn on the server, with its values for each filter. */
export type FilterRow = { id: string; values: string[][]; node: React.ReactNode };

/** The filter bar and the table; only the rows matching every dropdown are shown. */
export function FilteredTable({
  label,
  filters,
  head,
  rows,
}: {
  /** The table's title, e.g. "Assignments (67)": names the filter bar for screen readers. */
  label: string;
  filters: TableFilter[];
  head: React.ReactNode;
  rows: FilterRow[];
}): React.ReactElement {
  // What the manager picked in each dropdown, by filter name. Empty = everything shown. It
  // survives a save (the server sends fresh rows, but this component stays mounted).
  const [picked, setPicked] = useState<Record<string, string>>({});
  const active = activeChoices(filters, picked);
  const shown = rows.filter((row) => rowMatches(row.values, active));
  const filtering = active.some((choice) => choice !== ALL);

  return (
    <>
      {/* The filter bar: an icon, one dropdown per filter, then the count and Clear while a
          filter is on. It sits outside the scrolling area, so it stays put on a phone. A group
          named after the table, because one page can have several "Filter by brand" dropdowns. */}
      {filters.length > 0 && (
        <div
          role="group"
          aria-label={`Filters for ${label}`}
          className="flex flex-wrap items-center gap-2 pb-3"
        >
          <ListFilter aria-hidden className="text-muted-foreground size-4" />
          {filters.map((f, i) => (
            <Select
              key={f.name}
              value={active[i]}
              onValueChange={(value) => setPicked((prev) => ({ ...prev, [f.name]: value }))}
            >
              <SelectTrigger className="w-52" aria-label={`Filter by ${f.name}`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent {...LIST_BELOW}>
                <SelectItem value={ALL}>{f.all}</SelectItem>
                <SelectSeparator />
                {f.options.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ))}
          {/* aria-live: a screen reader announces the new count after each choice. */}
          <p aria-live="polite" className="text-muted-foreground text-xs">
            {filtering ? `Showing ${shown.length} of ${rows.length}` : ""}
          </p>
          {filtering && (
            <Button variant="ghost" size="sm" onClick={() => setPicked({})}>
              <X />
              Clear
            </Button>
          )}
        </div>
      )}
      {/* The table scrolls sideways on narrow screens; the header row comes from the server. */}
      <div className="relative overflow-x-auto">
        <table className="w-full text-sm">
          {head}
          <tbody>
            {shown.map((row) => (
              <Fragment key={row.id}>{row.node}</Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
