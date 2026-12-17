// [FRONTEND · page]
// What: Friendly error screen shown when a dashboard page fails to load.
// Why:  Never show a blank page or a stack trace to the manager (CLAUDE.md §9).

"use client";

import { CircleX } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

// Next.js shows this component in place of a page that throws an error; `retry` tries to render the
// page again. It must be a client component because it handles a click.
// Shown when a dashboard page fails to load (e.g. the database is unreachable). The sidebar and
// header stay usable; technical details are in the server log, not on screen (CLAUDE.md §9).
export default function DashboardError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}): React.ReactElement {
  // Log the error in the browser console for debugging. The screen shows a plain message only.
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 p-10 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-red-500/10">
        <CircleX className="size-5 text-red-700 dark:text-red-300" aria-hidden />
      </span>
      <div>
        <h1 className="text-lg font-semibold">This page could not be loaded</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          The roster data could not be read just now. Please try again in a moment.
        </p>
      </div>
      <Button onClick={retry}>Try again</Button>
    </div>
  );
}
