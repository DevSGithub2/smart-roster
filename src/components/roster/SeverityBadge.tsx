// [FRONTEND · server component]
// What: The red 'Error' or orange 'Warning' badge, always with an icon and a word.
// Why:  D7: mandatory rules and preferences must look different. Colour alone is not accessible.

import { CircleX, AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Severity } from "@/lib/scheduler/types";
import { cn } from "@/lib/utils";

// Colour is never the only signal (CLAUDE.md §12): each badge has an icon and a word too.
const STYLE: Record<Severity, { label: string; icon: typeof CircleX; className: string }> = {
  error: {
    label: "Error",
    icon: CircleX,
    className: "bg-red-500/10 text-red-700 dark:bg-red-500/20 dark:text-red-300",
  },
  warning: {
    label: "Warning",
    icon: AlertTriangle,
    className: "bg-orange-500/10 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300",
  },
};

// Draws the badge for "error" or "warning" from the STYLE table above.
export function SeverityBadge({ severity }: { severity: Severity }): React.ReactElement {
  const { label, icon: Icon, className } = STYLE[severity];
  return (
    <Badge variant="outline" className={cn("border-transparent", className)}>
      <Icon aria-hidden />
      {label}
    </Badge>
  );
}
