// [SHARED HELPER · pure view builder]
// What: For each conflict, a plain "How to fix" sentence and the links that take the manager to
//       the exact page where it is fixed: the roster on that day, the person's time off, the brand's
//       coverage rules, the company limit.
// Why:  An error is only useful if the manager knows what to do next (C5, D8). One pure function
//       per conflict type keeps the advice consistent everywhere and easy to test.

import type { MonthKey } from "@/lib/month";
import type { ConflictType, EntryStatus, ISODate } from "@/lib/scheduler/types";
import { rosterHref } from "./links";

/** What the guide needs to know about one conflict, with names already looked up. */
export type GuideInput = {
  type: ConflictType;
  month: MonthKey;
  date: ISODate;
  brand: { id: string; name: string } | null;
  employee: { id: string; name: string } | null;
  /** What the named person's own cell says that day (e.g. LEAVE): picks the "see their leave" link. */
  employeeStatus: EntryStatus | null;
  /** How many people the panel offers as one-click cover (coverage gaps only). */
  quickFixes: number;
};

export type GuideLink = { label: string; href: string };
export type ConflictGuide = { howToFix: string; links: GuideLink[] };

// Absences entered on the Leaves page (a weekly off is planned by the engine instead).
const TIME_OFF: ReadonlySet<EntryStatus> = new Set(["LEAVE", "COMP_OFF", "UNAVAILABLE"]);

const withParam = (href: string, key: string, value: string): string =>
  `${href}${href.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(value)}`;

/** The roster page of a brand or person, scrolled to the day (and optionally with its editor open). */
function rosterDay(input: GuideInput, kind: "brand" | "employee", edit = false): string {
  const id = kind === "brand" ? input.brand!.id : input.employee!.id;
  const href = withParam(rosterHref({ kind, id }, input.month), "day", input.date);
  return edit ? withParam(href, "edit", input.employee!.id) : href;
}

/** A Manage page with its search box already filled in, e.g. /rules?month=…&q=Inkwell Books. */
const manage = (path: string, month: MonthKey, q: string): string =>
  withParam(`${path}?month=${month}`, "q", q);

/** The advice and the links for one conflict. */
export function conflictGuide(input: GuideInput): ConflictGuide {
  const { brand, employee } = input;
  const links: GuideLink[] = [];
  const add = (label: string, href: string): void => void links.push({ label, href });

  switch (input.type) {
    case "NO_COVERAGE":
    case "UNDER_MIN_STAFF":
    case "OFF_OR_LEAVE_ON_REQUIRED_DAY": {
      if (brand) add(`See ${brand.name} on this day`, rosterDay(input, "brand"));
      if (employee && input.employeeStatus && TIME_OFF.has(input.employeeStatus))
        add(`See ${employee.name}'s time off`, manage("/leaves", input.month, employee.name));
      if (brand)
        add(`Add a permanent backup for ${brand.name}`, manage("/rules", input.month, brand.name));
      const howToFix =
        input.type === "NO_COVERAGE"
          ? "Nobody is assigned to this work. Assign someone below for this day, then add a primary person under Coverage rules so it is staffed from now on."
          : input.quickFixes > 0
            ? "Assign one of the people below to cover this day (one click; the roster is re-checked at once). To stop it happening again, add a permanent backup for this brand (Coverage rules → Add assignment, kind: Backup)."
            : "Nobody is free to cover this day. Open the roster to move someone's weekly off, or add a backup for this brand under Coverage rules.";
      return { howToFix, links };
    }
    case "TOO_MANY_CONSECUTIVE_DAYS":
    case "WEEKLY_OFF_MISSING": {
      if (employee) add(`Open ${employee.name}'s roster`, rosterDay(input, "employee"));
      if (input.type === "TOO_MANY_CONSECUTIVE_DAYS")
        add("Change the days-in-a-row limit", `/rules?month=${input.month}#company-rules`);
      const what = input.type === "TOO_MANY_CONSECUTIVE_DAYS" ? "this stretch" : "that week";
      const howToFix = `Give ${employee?.name ?? "them"} one day off in ${what}, with someone covering their work that day. Fix it lists the days that work: each was checked to clear this error without creating a new one.`;
      return { howToFix, links };
    }
    case "OVER_CAPACITY":
    case "SHIFT_CLASH": {
      if (employee) add(`Edit ${employee.name}'s day`, rosterDay(input, "employee", true));
      const howToFix =
        input.type === "OVER_CAPACITY"
          ? "Open the day and untick some brand-processes, then cover them with someone else."
          : "Open the day and keep only the brand-processes of one shift.";
      return { howToFix, links };
    }
    case "MULTI_BRAND_GAP": {
      if (employee) {
        add(`Open ${employee.name}'s roster`, rosterDay(input, "employee"));
        if (input.employeeStatus && TIME_OFF.has(input.employeeStatus))
          add(`See ${employee.name}'s time off`, manage("/leaves", input.month, employee.name));
      }
      return {
        howToFix:
          "One absence leaves several brands short. Each brand's gap is listed separately with people who can cover it: fix those.",
        links,
      };
    }
    case "PREFERENCE_VIOLATED": {
      if (employee) {
        add(`Open ${employee.name}'s roster`, rosterDay(input, "employee"));
        add(
          `Change ${employee.name}'s preferred days`,
          manage("/employees", input.month, employee.name),
        );
      }
      return {
        howToFix:
          "No action needed: client coverage or a company rule came first. The roster is valid.",
        links,
      };
    }
  }
}
