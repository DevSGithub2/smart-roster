// [FRONTEND · server component]
// What: Top bar: mobile menu, month picker, Generate · Validate · Publish buttons, notification
//       bell, dark-mode toggle.
// Why:  Keeps the main roster actions on every page (CLAUDE.md §12). Parts that read the URL load
//       inside Suspense.

import { Suspense } from "react";
import { MobileNav } from "./MobileNav";
import { MonthPicker, MonthPickerFallback } from "./MonthPicker";
import { NotificationBell, NotificationBellFallback } from "./NotificationBell";
import { RosterActions, RosterActionsFallback } from "./RosterActions";
import { ThemeToggle } from "./ThemeToggle";

// Server component. `sticky top-0` keeps the bar on screen while scrolling. Its background is
// solid, so the page scrolling under it never shows through.
export function Header(): React.ReactElement {
  return (
    <header className="bg-background sticky top-0 z-20 flex h-14 items-center gap-1 border-b px-2 sm:gap-2 sm:px-4 lg:px-6">
      {/* Menu button, shown only on phones and small tablets. */}
      <MobileNav />
      {/* The month picker reads the URL, which is only known when a request arrives, so it waits
          in Suspense behind a same-sized placeholder. */}
      <Suspense fallback={<MonthPickerFallback />}>
        <MonthPicker />
      </Suspense>
      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        {/* Reads ?month= from the URL, which is only known at request time. */}
        <Suspense fallback={<RosterActionsFallback />}>
          <RosterActions />
        </Suspense>
        {/* Loads the activity log from the database, so it waits in Suspense too. */}
        <Suspense fallback={<NotificationBellFallback />}>
          <NotificationBell />
        </Suspense>
        {/* No room on phones: there it moves into the slide-out menu (MobileNav). */}
        <div className="hidden sm:block">
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
