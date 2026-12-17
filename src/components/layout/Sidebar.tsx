// [FRONTEND · server component]
// What: Left navigation on desktop: app name and links to every page.
// Why:  One consistent way to move around the app (CLAUDE.md §12).

import { Suspense } from "react";
import { ActiveNavLinks } from "./ActiveNavLinks";
import { Brand } from "./Brand";
import { NavLinks } from "./NavLinks";

// Shown only on large screens (`hidden lg:flex`); phones use MobileNav instead.
export function Sidebar(): React.ReactElement {
  return (
    <aside className="bg-sidebar sticky top-0 hidden h-screen w-60 shrink-0 flex-col gap-6 border-r px-3 py-5 lg:flex">
      <Brand />
      {/* Until the URL is known, show the links without a highlight; then ActiveNavLinks takes
          over. */}
      <Suspense fallback={<NavLinks pathname={null} month={null} />}>
        <ActiveNavLinks />
      </Suspense>
    </aside>
  );
}
