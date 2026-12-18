// [FRONTEND · helper]
// What: The list of pages in the navigation, grouped into sections, with their icons.
// Why:  One list for both menus, so adding a page means one line here.

import {
  BookOpen,
  Building2,
  CalendarDays,
  CalendarOff,
  LayoutDashboard,
  ListChecks,
  type LucideIcon,
  Network,
  PartyPopper,
  Users,
  Workflow,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };
export type NavSection = { title: string; items: NavItem[] };

// Single source for the sidebar and the mobile menu, so they never drift apart.
export const NAV_SECTIONS: NavSection[] = [
  {
    title: "Plan",
    items: [
      { href: "/", label: "Overview", icon: LayoutDashboard },
      { href: "/roster", label: "Roster", icon: CalendarDays },
      { href: "/guide", label: "Guide", icon: BookOpen },
    ],
  },
  {
    title: "Manage",
    items: [
      { href: "/employees", label: "Employees", icon: Users },
      { href: "/brands", label: "Brands", icon: Building2 },
      { href: "/processes", label: "Processes", icon: Workflow },
      { href: "/pods", label: "Pods", icon: Network },
      { href: "/rules", label: "Coverage rules", icon: ListChecks },
      { href: "/leaves", label: "Leaves & comp-offs", icon: CalendarOff },
      { href: "/holidays", label: "Holidays", icon: PartyPopper },
    ],
  },
];

// Is this link the current page? "/" must match exactly; other links also match their sub-pages (so
// /roster/brands/... highlights Roster).
export function isActive(href: string, pathname: string | null): boolean {
  if (!pathname) return false;
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
