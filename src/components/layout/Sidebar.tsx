// [FRONTEND · server component]
// What: Left navigation on desktop: app name and links to every page.
// Why:  One consistent way to move around the app (CLAUDE.md §12).

import { Suspense } from "react";
import { ActiveNavLinks } from "./ActiveNavLinks";
import { Brand } from "./Brand";
import { NavLinks } from "./NavLinks";

export function Sidebar(): React.ReactElement {
  return (
    <aside className="bg-sidebar sticky top-0 hidden h-screen w-60 shrink-0 flex-col gap-6 border-r px-3 py-5 lg:flex">
      <Brand />
      <Suspense fallback={<NavLinks pathname={null} month={null} />}>
        <ActiveNavLinks />
      </Suspense>
    </aside>
  );
}
