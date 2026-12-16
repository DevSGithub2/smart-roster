import { NAV_SECTIONS } from "./nav";
import { EmptyState } from "./EmptyState";
import { PageShell } from "./PageShell";

// What each not-yet-built page will do, and the build step (CLAUDE.md §14) that delivers it.
const PLANNED: Record<string, { description: string; step: number }> = {
  "/roster": {
    description: "Company, pod, brand, process and employee views of the monthly roster.",
    step: 8,
  },
  "/employees": {
    description: "Employees, their pod, role, weekly-off pattern and daily capacity.",
    step: 9,
  },
  "/brands": { description: "Brands, their pod and assigned employees.", step: 9 },
  "/processes": {
    description: "The process catalogue: CS, ACC, RET, NDR and custom processes.",
    step: 9,
  },
  "/pods": { description: "Pods and their pod leads.", step: 9 },
  "/rules": {
    description: "Operating calendar and minimum staffing per brand and process.",
    step: 9,
  },
  "/leaves": { description: "Planned leaves, comp-offs and ad-hoc unavailability.", step: 9 },
  "/holidays": {
    description: "The public-holiday calendar applied by each brand's rules.",
    step: 9,
  },
};

export function PlaceholderPage({ href }: { href: keyof typeof PLANNED }): React.ReactElement {
  const item = NAV_SECTIONS.flatMap((s) => s.items).find((i) => i.href === href);
  const plan = PLANNED[href];
  if (!item || !plan) throw new Error(`No nav entry for ${href}`);

  return (
    <PageShell title={item.label} description={plan.description}>
      <EmptyState
        icon={item.icon}
        title="Not built yet"
        description={`This page arrives in build step ${plan.step}.`}
      />
    </PageShell>
  );
}
