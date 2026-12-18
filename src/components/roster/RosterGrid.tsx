// [FRONTEND · server component]
// What: The roster table: one row per employee, one column per day, plus a coverage row per
//       brand-process showing ✓ / ⚠ / ✕.
// Why:  The heart of the UI (C3, E6): who works, who is off, and whether each brand-process is
//       covered each day. Sticky headers for wide months.

import Link from "next/link";
import type { GridDay, RosterView } from "@/lib/roster/types";
import { cn } from "@/lib/utils";
import { GridEditor, type EditOptions, type GridFocus } from "./GridEditor";
import { GridTooltip } from "./GridTooltip";
import { CELL_CLASS, COVERAGE_STYLE } from "./statusStyles";

/**
 * The month as a table: one row per employee, one column per day, then a coverage row per
 * brand-process (✓ met · ⚠ short · ✕ uncovered). Sticky names and dates keep it readable when
 * scrolled (CLAUDE.md §12). Server-rendered: each cell's detail is a data-tip that GridTooltip
 * shows at once on hover, so there is still no JS per cell.
 */
export function RosterGrid({
  view,
  editOptions,
  focus = null,
}: {
  view: RosterView;
  editOptions: EditOptions;
  /** A day to highlight (and maybe a cell to open), from a link on the Overview. */
  focus?: GridFocus | null;
}): React.ReactElement {
  // Total columns = one per day + the name column (section rows span all of them).
  const columns = view.days.length + 1;
  // Shading of a day's column: the highlighted day wins over today, holidays and Sundays.
  const shade = (day: GridDay): string | undefined =>
    day.date === focus?.date ? "bg-amber-200/60 dark:bg-amber-500/20" : dayShade(day);
  return (
    <GridEditor options={editOptions} focus={focus}>
      <GridTooltip>
        <div className="bg-card relative max-h-[72vh] overflow-auto rounded-xl border">
          <table className="w-full border-separate border-spacing-0 text-xs">
            {/* A hidden caption that explains the cell codes to screen-reader users. */}
            <caption className="sr-only">
              {view.title} roster. Rows are employees, columns are days. Cell codes: a number is how
              many brand-processes the person covers, Off is a weekly off, L leave, CO comp-off, H
              public holiday, NA unavailable. Coverage rows: ✓ covered, ⚠ short, ✕ uncovered, · not
              an operating day.
            </caption>
            {/* Header row, sticky to the top. Its first cell is also sticky to the left, so
              "Employee" stays in the corner. */}
            <thead className="bg-card sticky top-0 z-20">
              <tr>
                <th
                  scope="col"
                  className="bg-card sticky left-0 z-30 min-w-48 border-b px-3 text-left"
                >
                  Employee
                </th>
                {view.days.map((d) => (
                  <th
                    key={d.date}
                    scope="col"
                    data-day={d.date}
                    data-tip={d.holiday ?? undefined}
                    className={cn("min-w-9 border-b px-0 py-1.5 text-center font-normal", shade(d))}
                  >
                    <span className="text-muted-foreground block text-[10px]">{d.weekday}</span>
                    <span className={cn("block font-semibold", d.isToday && "text-primary")}>
                      {d.dayOfMonth}
                    </span>
                    {d.holiday && <span className="sr-only">, holiday: {d.holiday}</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {/* One block of rows per group (a pod, or primaries and backups on a brand view). */}
              {view.groups.map((group) => (
                <GroupRows
                  key={group.id}
                  group={group}
                  days={view.days}
                  columns={columns}
                  shade={shade}
                />
              ))}
              <tr>
                <th
                  scope="row"
                  className="bg-card sticky left-0 border-t px-3 py-1.5 text-left font-medium"
                >
                  Working
                </th>
                {/* Totals row: how many people in this view work each day (E6). */}
                {view.workingPerDay.map((n, i) => (
                  <td
                    key={view.days[i].date}
                    className={cn("border-t text-center tabular-nums", shade(view.days[i]))}
                  >
                    {n}
                  </td>
                ))}
              </tr>
              {view.coverage.length > 0 && (
                <SectionRow columns={columns} title="Coverage by brand-process" />
              )}
              {/* One coverage row per brand-process: ✓ met, ⚠ short, ✕ uncovered, · closed.
                Hovering shows who covers it (data-tip); screen readers get the same text. */}
              {view.coverage.map((row) => (
                <tr key={row.id}>
                  <th scope="row" className="bg-card sticky left-0 px-3 py-1 text-left font-normal">
                    <Link href={row.href} className="hover:underline">
                      {row.label}
                    </Link>
                  </th>
                  {row.cells.map((cell, i) => {
                    const style = COVERAGE_STYLE[cell.state];
                    return (
                      <td key={view.days[i].date} className={cn("p-0.5", shade(view.days[i]))}>
                        <span
                          role="img"
                          aria-label={cell.title}
                          data-tip={cell.title}
                          className={cn("coverage-cell", style.className)}
                        >
                          {style.symbol}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GridTooltip>
    </GridEditor>
  );
}

// Rows for one group: a heading row, then one row per employee. data-emp and data-name on each <tr>
// tell GridEditor whose row was clicked.
function GroupRows({
  group,
  days,
  columns,
  shade,
}: {
  group: RosterView["groups"][number];
  days: GridDay[];
  columns: number;
  shade: (day: GridDay) => string | undefined;
}): React.ReactElement {
  return (
    <>
      <SectionRow columns={columns} title={group.title} href={group.href} />
      {group.rows.map((row) => (
        <tr key={row.id} data-emp={row.id} data-name={row.name}>
          <th scope="row" className="bg-card sticky left-0 z-10 px-3 py-0.5 text-left font-normal">
            <Link href={row.href} className="font-medium hover:underline">
              {row.name}
            </Link>
            {/* A real space, not just a margin, so screen readers and copy-paste don't run the
                name and the role together. */}
            {row.detail && (
              <>
                {" "}
                <span className="text-muted-foreground ml-1">{row.detail}</span>
              </>
            )}
          </th>
          {/* One button per day. data-date, data-status and data-bps carry the cell's data for
              the editor; a red ring marks an error, a grey ring a note, a dotted underline a manual edit. */}
          {row.cells.map((cell, i) => (
            <td key={days[i].date} className={cn("p-0.5", shade(days[i]))}>
              <button
                type="button"
                data-tip={`${cell.title} · click to edit`}
                aria-label={`${cell.title} · click to edit`}
                data-date={days[i].date}
                data-status={cell.status}
                data-bps={
                  cell.brandProcessIds.length > 0 ? cell.brandProcessIds.join(",") : undefined
                }
                className={cn(
                  "roster-cell w-full",
                  CELL_CLASS[cell.status],
                  cell.flag === "error" && "ring-2 ring-red-500 ring-inset",
                  cell.flag === "warning" && "ring-1 ring-slate-400 ring-inset dark:ring-slate-500",
                  cell.manual && "underline decoration-dotted underline-offset-2",
                )}
              >
                {cell.label}
              </button>
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

// A full-width grey heading row (a pod name, "Coverage by brand-process"). Its text is sticky, so
// it stays visible when scrolling sideways.
function SectionRow({
  columns,
  title,
  href,
}: {
  columns: number;
  title: string;
  href?: string | null;
}): React.ReactElement {
  return (
    <tr>
      <th
        scope="colgroup"
        colSpan={columns}
        className="bg-muted/60 text-muted-foreground border-y px-3 py-1 text-left text-[11px] font-semibold tracking-wide uppercase"
      >
        <span className="sticky left-3">
          {href ? (
            <Link href={href} className="hover:underline">
              {title}
            </Link>
          ) : (
            title
          )}
        </span>
      </th>
    </tr>
  );
}

/** Sundays and public holidays are shaded; today is tinted with the accent colour. */
function dayShade(day: GridDay): string | undefined {
  if (day.isToday) return "bg-primary/10";
  if (day.holiday) return "bg-blue-500/5";
  if (day.isSunday) return "bg-muted/50";
  return undefined;
}
