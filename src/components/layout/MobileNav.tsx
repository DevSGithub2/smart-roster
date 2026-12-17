// [FRONTEND · client component (runs in the browser)]
// What: The slide-out menu on phones (the sidebar is hidden on small screens), with the dark-mode
//       toggle on the smallest screens, where the header has no room for it.
// Why:  The app must work on phones. Opening a menu is a click, so it runs in the browser.

"use client";

import { Menu } from "lucide-react";
import { Suspense, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ActiveNavLinks } from "./ActiveNavLinks";
import { Brand } from "./Brand";
import { NavLinks } from "./NavLinks";
import { ThemeToggle } from "./ThemeToggle";

/** Slide-out menu for screens narrower than the `lg` breakpoint. */
export function MobileNav(): React.ReactElement {
  // Whether the slide-out panel is open. `close` is passed to the links, so tapping one closes the
  // menu.
  const [open, setOpen] = useState(false);
  const close = (): void => setOpen(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
          <Menu />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-64 gap-6 px-3 py-5">
        <SheetTitle className="sr-only">Navigation</SheetTitle>
        <Brand />
        <Suspense fallback={<NavLinks pathname={null} month={null} onNavigate={close} />}>
          <ActiveNavLinks onNavigate={close} />
        </Suspense>
        {/* On phones the header is full (month, 3 actions, bell), so dark mode lives here. From
            the `sm` width up it is in the header instead. */}
        <div className="mt-auto flex items-center justify-between px-2 sm:hidden">
          <span className="text-muted-foreground text-sm">Dark mode</span>
          <ThemeToggle />
        </div>
      </SheetContent>
    </Sheet>
  );
}
