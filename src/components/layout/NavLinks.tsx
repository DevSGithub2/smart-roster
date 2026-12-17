// [FRONTEND · server component]
// What: Draws the list of navigation links and highlights the current page.
// Why:  Shared by the sidebar and the mobile menu; it carries ?month= into every link so switching
//       pages keeps the month.

import Link from "next/link";
import { cn } from "@/lib/utils";
import { isActive, NAV_SECTIONS } from "./nav";

type NavLinksProps = {
  /** Current path, or null while it is not known yet (prerender fallback). */
  pathname: string | null;
  /** Carried into every link so switching pages keeps the selected month. */
  month: string | null;
  onNavigate?: () => void;
};

// Draws each menu section (Plan, Manage) with its links.
export function NavLinks({ pathname, month, onNavigate }: NavLinksProps): React.ReactElement {
  return (
    <nav aria-label="Main" className="flex flex-col gap-6">
      {NAV_SECTIONS.map((section) => (
        <div key={section.title} className="flex flex-col gap-1">
          <p className="text-muted-foreground px-3 text-xs font-medium tracking-wide uppercase">
            {section.title}
          </p>
          {/* One link per page. The current page gets aria-current="page" (read out by screen
              readers) and the accent colour. */}
          {section.items.map(({ href, label, icon: Icon }) => {
            const active = isActive(href, pathname);
            return (
              <Link
                key={href}
                href={month ? `${href}?month=${month}` : href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors",
                  "focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none",
                  active
                    ? "bg-primary/10 text-primary font-medium"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                {label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
