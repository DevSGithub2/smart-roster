// [FRONTEND · server component]
// What: Top bar: mobile menu, month picker, Generate · Validate · Publish buttons, dark-mode
//       toggle.
// Why:  Keeps the main roster actions on every page (CLAUDE.md §12). Parts that read the URL load
//       inside Suspense.

import { Suspense } from "react";
import { MobileNav } from "./MobileNav";
import { MonthPicker, MonthPickerFallback } from "./MonthPicker";
import { RosterActions, RosterActionsFallback } from "./RosterActions";
import { ThemeToggle } from "./ThemeToggle";

export function Header(): React.ReactElement {
  return (
    <header className="bg-background/80 sticky top-0 z-20 flex h-14 items-center gap-1 border-b px-2 backdrop-blur sm:gap-2 sm:px-4 lg:px-6">
      <MobileNav />
      <Suspense fallback={<MonthPickerFallback />}>
        <MonthPicker />
      </Suspense>
      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        {/* Reads ?month= from the URL, which is only known at request time. */}
        <Suspense fallback={<RosterActionsFallback />}>
          <RosterActions />
        </Suspense>
        <ThemeToggle />
      </div>
    </header>
  );
}
