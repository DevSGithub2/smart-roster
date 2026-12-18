// [FRONTEND · client component (runs in the browser)]
// What: A Manage table with a search box and filter dropdowns above it (e.g. "Search…",
//       "All pods ▾"): typing or picking shows only the matching rows, with "Showing 4 of 67" and a
//       Clear button. A link can fill the search box in advance (?q=Inkwell Books).
// Why:  Long tables are hard to scan; finding one brand, pod or employee should take one word.
//       Filtering happens in the browser, so it is instant and needs no page reload. The rows
//       themselves are still drawn on the server by AdminSection. A long filter list (all 32
//       employees, all 20 brands) gets a search box inside its dropdown; a short one (pods, roles)
//       stays a plain dropdown.

"use client";

import { ListFilter, Search, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Fragment, useState } from "react";
import { LIST_BELOW } from "@/components/layout/listBelow";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchSelect } from "@/components/ui/SearchSelect";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ALL, activeChoices, matchesSearch, rowMatches, type TableFilter } from "@/lib/tableFilter";

// A filter list longer than this gets a search box inside its dropdown.
const SEARCH_FROM = 8;

/** One table row drawn on the server, with its values for each filter and its searchable text. */
export type FilterRow = { id: string; values: string[][]; text: string; node: React.ReactNode };

/** The search box, the filter bar and the table; only rows matching all of them are shown. */
export function FilteredTable({
  label,
  noun,
  filters,
  head,
  columns,
  rows,
}: {
  /** The table's title, e.g. "Assignments (67)": names the filter bar for screen readers. */
  label: string;
  /** What one row is, e.g. "assignment": used in the search box's placeholder. */
  noun: string;
  filters: TableFilter[];
  head: React.ReactNode;
  /** How many columns the table has, so the "nothing found" row spans all of them. */
  columns: number;
  rows: FilterRow[];
}): React.ReactElement {
  // The search box starts with ?q= from the URL, so a link from the Overview (e.g. "Add a permanent
  // backup for Inkwell Books") opens this page already showing the right rows. Next.js may keep this
  // page mounted (hidden) after leaving it, so a new ?q= from a later link replaces the old search.
  const urlQuery = useSearchParams().get("q") ?? "";
  const [query, setQuery] = useState(urlQuery);
  const [seenUrlQuery, setSeenUrlQuery] = useState(urlQuery);
  if (urlQuery !== seenUrlQuery) {
    setSeenUrlQuery(urlQuery);
    setQuery(urlQuery);
  }
  const plural = noun.endsWith("s") ? `${noun}es` : `${noun}s`;
  // What the manager picked in each dropdown, by filter name. Empty = everything shown. Both survive
  // a save (the server sends fresh rows, but this component stays mounted).
  const [picked, setPicked] = useState<Record<string, string>>({});
  const active = activeChoices(filters, picked);
  const shown = rows.filter(
    (row) => rowMatches(row.values, active) && matchesSearch(row.text, query),
  );
  const filtering = query.trim() !== "" || active.some((choice) => choice !== ALL);

  return (
    <>
      {/* The bar: search box, one dropdown per filter, then the count and Clear while anything
          narrows the list. A group named after the table, because one page can have several
          tables, each with its own "Search" and "Filter by brand". */}
      <div
        role="group"
        aria-label={`Search and filters for ${label}`}
        className="flex flex-wrap items-center gap-2 pb-3"
      >
        <div className="relative w-full sm:w-64">
          <Search
            aria-hidden
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
          />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Search ${plural}…`}
            aria-label={`Search ${label}`}
            className="pl-8"
          />
        </div>
        {filters.length > 0 && <ListFilter aria-hidden className="text-muted-foreground size-4" />}
        {filters.map((f, i) =>
          f.options.length > SEARCH_FROM ? (
            <SearchSelect
              key={f.name}
              className="w-52"
              ariaLabel={`Filter by ${f.name}`}
              value={active[i] ?? ALL}
              onChange={(value) => setPicked((prev) => ({ ...prev, [f.name]: value }))}
              options={[{ value: ALL, label: f.all }, ...f.options]}
            />
          ) : (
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
          ),
        )}
        {/* aria-live: a screen reader announces the new count after each change. */}
        <p aria-live="polite" className="text-muted-foreground text-xs">
          {filtering ? `Showing ${shown.length} of ${rows.length}` : ""}
        </p>
        {filtering && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setQuery("");
              setPicked({});
            }}
          >
            <X />
            Clear
          </Button>
        )}
      </div>
      {/* The table scrolls sideways on narrow screens; the header row comes from the server. */}
      <div className="relative overflow-x-auto">
        <table className="w-full text-sm">
          {head}
          <tbody>
            {shown.map((row) => (
              <Fragment key={row.id}>{row.node}</Fragment>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={columns} className="text-muted-foreground px-2 py-6 text-center">
                  No {plural} match. Try another word, or press Clear.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
