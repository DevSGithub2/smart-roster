// [FRONTEND · server component]
// What: Frame of every management page: title, description, and its sections loading inside
//       Suspense.
// Why:  All management pages look and load the same way.

import { Suspense } from "react";
import { PageShell } from "@/components/layout/PageShell";
import { Skeleton } from "@/components/ui/skeleton";

/** Frame of every management page: data-driven sections load inside Suspense. */
export function AdminPage({
  title,
  description,
  intro,
  children,
}: {
  title: string;
  description: string;
  /** Optional static guide shown above the tables; it needs no data, so it appears at once. */
  intro?: React.ReactNode;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <PageShell title={title} description={description}>
      {intro}
      {/* The sections load their rows from the database; until then a grey skeleton shows. */}
      <Suspense
        fallback={
          <div aria-busy="true" aria-label="Loading" className="flex flex-col gap-4">
            <Skeleton className="h-64 rounded-xl" />
          </div>
        }
      >
        {children}
      </Suspense>
    </PageShell>
  );
}

/** Small grey text used in table cells. */
export function Muted({ children }: { children: React.ReactNode }): React.ReactElement {
  return <span className="text-muted-foreground">{children}</span>;
}
