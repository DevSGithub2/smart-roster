// [FRONTEND · server component]
// What: The four headline cards: employees, brands, coverage %, open errors and notes.
// Why:  The manager sees the month's health in one glance (CLAUDE.md §12, E6).

import { AlertTriangle, Building2, ShieldCheck, Users, type LucideIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { MonthOverview } from "@/server/services/overviewService";

type Stat = {
  label: string;
  icon: LucideIcon;
  value: React.ReactNode;
  detail: string;
  /** 0–100: draws a thin bar under the number (the Coverage card). */
  bar?: number;
};

/** Headline numbers for the month (CLAUDE.md §12). Coverage and conflicts wait for a roster. */
export function StatCards({ team, summary }: MonthOverview): React.ReactElement {
  // The four cards as data; the JSX below draws each one the same way. Coverage and conflicts show
  // "—" until a roster exists.
  const stats: Stat[] = [
    {
      label: "Employees",
      icon: Users,
      value: team.employees,
      detail: `active in ${team.pods} pod${team.pods === 1 ? "" : "s"}`,
    },
    {
      label: "Brands",
      icon: Building2,
      value: team.brands,
      detail: `${team.brandProcesses} brand-processes to staff`,
    },
    {
      label: "Coverage",
      icon: ShieldCheck,
      value: summary ? `${summary.coveragePct}%` : "—",
      bar: summary?.coveragePct,
      detail: summary
        ? `${summary.coveredDays} of ${summary.requiredDays} required days fully staffed`
        : "Generate a roster to see coverage",
    },
    {
      label: "Open conflicts",
      icon: AlertTriangle,
      value: summary ? (
        <>
          <span className={summary.errors > 0 ? "text-red-700 dark:text-red-300" : undefined}>
            {summary.errors}
          </span>
          <span className="text-muted-foreground text-base font-normal"> errors</span>
        </>
      ) : (
        "—"
      ),
      detail: summary ? `and ${summary.warnings} notes (no action needed)` : "Nothing checked yet",
    },
  ];

  return (
    <section aria-label="Summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {/* Two cards per row on phones, four on large screens. */}
      {stats.map(({ label, icon: Icon, value, detail, bar }) => (
        <Card key={label} className="[--card-spacing:--spacing(3)]">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-muted-foreground text-sm font-medium">{label}</CardTitle>
            <Icon className="text-muted-foreground size-4" aria-hidden />
          </CardHeader>
          <CardContent>
            <p className="text-xl font-semibold">{value}</p>
            {/* The bar repeats the number above, so screen readers skip it. Green only at 100%. */}
            {bar !== undefined && (
              <div aria-hidden className="bg-muted mt-1.5 h-1.5 overflow-hidden rounded-full">
                <div
                  className={bar >= 100 ? "h-full bg-green-600" : "bg-primary h-full"}
                  style={{ width: `${Math.min(100, Math.max(0, bar))}%` }}
                />
              </div>
            )}
            <p className="text-muted-foreground mt-0.5 text-xs">{detail}</p>
          </CardContent>
        </Card>
      ))}
    </section>
  );
}
