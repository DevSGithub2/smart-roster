// [FRONTEND · server component]
// What: The red 'Error' badge or the grey 'Note' badge, always with an icon and a word.
// Why:  D7: mandatory rules and preferences must look different. A soft rule ("warning" inside
//       the engine) is shown as a calm grey Note, because the roster is still valid: only red is
//       an alarm. Colour alone is not accessible, so each badge also has an icon and a word.

import { CircleX, Info } from "lucide-react";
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
  // Severity "warning" in the engine = a Note on screen (Dev's choice, 18 Dec 2026).
  warning: {
    label: "Note",
    icon: Info,
    className: "bg-muted text-muted-foreground",
  },
};

// Draws the badge for "error" (Error) or "warning" (Note) from the STYLE table above.
export function SeverityBadge({ severity }: { severity: Severity }): React.ReactElement {
  const { label, icon: Icon, className } = STYLE[severity];
  return (
    <Badge variant="outline" className={cn("border-transparent", className)}>
      <Icon aria-hidden />
      {label}
    </Badge>
  );
}
