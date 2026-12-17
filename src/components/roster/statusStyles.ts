// [FRONTEND · helper]
// What: Colour classes for each cell status and coverage state.
// Why:  One place for the status colours from CLAUDE.md §12 (WORK green, LEAVE amber…).

import type { GridCell, CoverageCellView } from "@/lib/roster/types";

// Status colours from CLAUDE.md §12. Each cell also shows a text label, so colour is never alone.
export const CELL_CLASS: Record<GridCell["status"], string> = {
  WORK: "bg-green-500/15 text-green-800 dark:text-green-300",
  WEEKLY_OFF: "bg-zinc-500/15 text-zinc-600 dark:text-zinc-300",
  LEAVE: "bg-amber-500/20 text-amber-800 dark:text-amber-300",
  COMP_OFF: "bg-purple-500/15 text-purple-800 dark:text-purple-300",
  HOLIDAY: "bg-blue-500/15 text-blue-800 dark:text-blue-300",
  UNAVAILABLE: "bg-rose-500/15 text-rose-800 dark:text-rose-300",
  NONE: "text-muted-foreground",
};

// Symbol and colour for each coverage state in the coverage rows.
export const COVERAGE_STYLE: Record<
  CoverageCellView["state"],
  { symbol: string; className: string }
> = {
  MET: { symbol: "✓", className: "text-green-700 dark:text-green-400" },
  SHORT: { symbol: "⚠", className: "bg-orange-500/15 text-orange-700 dark:text-orange-300" },
  UNCOVERED: { symbol: "✕", className: "bg-red-500/20 font-bold text-red-700 dark:text-red-300" },
  CLOSED: { symbol: "·", className: "text-muted-foreground/60" },
};
