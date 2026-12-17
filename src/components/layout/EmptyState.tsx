// [FRONTEND · server component]
// What: The 'nothing here yet' box (icon, title, hint), e.g. 'No roster for this month yet'.
// Why:  Every view needs a helpful empty state (CLAUDE.md §12), drawn the same way everywhere.

import type { LucideIcon } from "lucide-react";

type EmptyStateProps = { icon: LucideIcon; title: string; description: string };

export function EmptyState({
  icon: Icon,
  title,
  description,
}: EmptyStateProps): React.ReactElement {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed px-6 py-16 text-center">
      <span className="bg-muted flex size-11 items-center justify-center rounded-full">
        <Icon className="text-muted-foreground size-5" aria-hidden />
      </span>
      <div>
        <p className="font-medium">{title}</p>
        <p className="text-muted-foreground mt-1 max-w-md text-sm">{description}</p>
      </div>
    </div>
  );
}
