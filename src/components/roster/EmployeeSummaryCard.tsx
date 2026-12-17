// [FRONTEND · server component]
// What: On the employee view: days worked, weekly offs, holidays and leave this month, plus what
//       they are assigned to.
// Why:  E5: an employee's month at a glance.

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { EmployeeSummary } from "@/lib/roster/types";
import { cn } from "@/lib/utils";
import { CELL_CLASS } from "./statusStyles";

/** Employee view extras (E5): days by status this month and what they are assigned to. */
export function EmployeeSummaryCard({ summary }: { summary: EmployeeSummary }): React.ReactElement {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>This month</CardTitle>
        </CardHeader>
        {/* One coloured tile per status: how many days this month. */}
        <CardContent className="grid grid-cols-3 gap-2">
          {summary.counts.map((c) => (
            <div key={c.status} className={cn("rounded-lg px-3 py-2", CELL_CLASS[c.status])}>
              <p className="text-lg font-semibold tabular-nums">{c.days}</p>
              <p className="text-xs">{c.label}</p>
            </div>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Assignments</CardTitle>
        </CardHeader>
        <CardContent>
          {/* Their assignments, primary first, each linking to that brand's roster. */}
          {summary.assignments.length === 0 ? (
            <p className="text-muted-foreground text-sm">No assignments: covers gaps only.</p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {summary.assignments.map((a) => (
                <li
                  key={`${a.label}-${a.kind}`}
                  className="flex items-center justify-between gap-2"
                >
                  <Link href={a.href} className="hover:underline">
                    {a.label}
                  </Link>
                  <Badge variant={a.kind === "primary" ? "secondary" : "outline"}>{a.kind}</Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
