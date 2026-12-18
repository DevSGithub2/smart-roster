// [FRONTEND · client component (runs in the browser)]
// What: Previous / next month buttons. The chosen month is stored in the URL (?month=2027-01).
// Why:  C1: the manager selects a month. Keeping it in the URL means every page and every link
//       agrees on the month.

"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { formatMonth, parseMonth, shiftMonth, type MonthKey } from "@/lib/month";

/**
 * The selected month lives in the URL (?month=YYYY-MM), not in client state,
 * so every page (server-rendered) can read it and links/bookmarks keep it.
 */
export function MonthPicker(): React.ReactElement {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const month = parseMonth(searchParams.get("month"));

  // Copy the current URL's query, change only `month`, and navigate. The page re-renders on the
  // server for the new month.
  const go = (next: MonthKey): void => {
    const params = new URLSearchParams(searchParams);
    params.set("month", next);
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="flex items-center sm:gap-1" role="group" aria-label="Roster month">
      <Button
        variant="ghost"
        size="icon"
        onClick={() => go(shiftMonth(month, -1))}
        aria-label="Previous month"
      >
        <ChevronLeft />
      </Button>
      {/* The month name: short on phones, long on bigger screens. aria-live announces the change
          to screen readers. On a 360 px phone the header has no spare room (menu, month, three
          actions, bell), so the short name gets only the width it needs: a wider box pushes the
          bell against the screen edge and its unread badge past it. */}
      <span className="min-w-20 text-center text-sm font-medium sm:min-w-32" aria-live="polite">
        <span className="sm:hidden">{formatMonth(month, "short")}</span>
        <span className="hidden sm:inline">{formatMonth(month)}</span>
      </span>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => go(shiftMonth(month, 1))}
        aria-label="Next month"
      >
        <ChevronRight />
      </Button>
    </div>
  );
}

/** Static stand-in shown while the URL is not available (prerender). */
export function MonthPickerFallback(): React.ReactElement {
  return <div className="bg-muted h-9 w-48 animate-pulse rounded-lg" aria-hidden />;
}
