import { AlertTriangle, Building2, CalendarDays, ShieldCheck, Users } from "lucide-react";
import { EmptyState } from "@/components/layout/EmptyState";
import { PageShell } from "@/components/layout/PageShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// Placeholder values until the database (Step 2) and services (Step 7) are connected.
const STATS = [
  { label: "Employees", icon: Users },
  { label: "Brands", icon: Building2 },
  { label: "Coverage", icon: ShieldCheck },
  { label: "Open conflicts", icon: AlertTriangle },
] as const;

export default function OverviewPage(): React.ReactElement {
  return (
    <PageShell
      title="Overview"
      description="Generate the month's roster, review coverage gaps and conflicts, then publish."
    >
      <section aria-label="Summary" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {STATS.map(({ label, icon: Icon }) => (
          <Card key={label}>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-muted-foreground text-sm font-medium">{label}</CardTitle>
              <Icon className="text-muted-foreground size-4" aria-hidden />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold">—</p>
            </CardContent>
          </Card>
        ))}
      </section>
      <EmptyState
        icon={CalendarDays}
        title="No roster yet"
        description="Once the data and scheduling engine are connected, pick a month and press Generate to build a draft roster."
      />
    </PageShell>
  );
}
