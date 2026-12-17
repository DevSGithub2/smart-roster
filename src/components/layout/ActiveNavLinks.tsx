// [FRONTEND · client component (runs in the browser)]
// What: Reads the current URL and month in the browser and passes them to NavLinks.
// Why:  Only the browser knows the current path, so this small part is a client component.

"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { NavLinks } from "./NavLinks";

/**
 * Reads the URL to highlight the current page and keep ?month= on links.
 * Must sit inside <Suspense> (cacheComponents): the fallback is plain <NavLinks>.
 */
export function ActiveNavLinks({ onNavigate }: { onNavigate?: () => void }): React.ReactElement {
  // usePathname and useSearchParams are browser hooks that read the current URL.
  const pathname = usePathname();
  const month = useSearchParams().get("month");
  return <NavLinks pathname={pathname} month={month} onNavigate={onNavigate} />;
}
