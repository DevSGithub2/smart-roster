"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { NavLinks } from "./NavLinks";

/**
 * Reads the URL to highlight the current page and keep ?month= on links.
 * Must sit inside <Suspense> (cacheComponents): the fallback is plain <NavLinks>.
 */
export function ActiveNavLinks({ onNavigate }: { onNavigate?: () => void }): React.ReactElement {
  const pathname = usePathname();
  const month = useSearchParams().get("month");
  return <NavLinks pathname={pathname} month={month} onNavigate={onNavigate} />;
}
