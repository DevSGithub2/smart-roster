// [TEST · unit (Vitest)]
// What: Checks the "How to fix" advice and the links each kind of conflict gets on the Overview.
// Why:  A link to the wrong page, or a gap with no way forward, is exactly the dead end this
//       feature exists to remove.

import { describe, expect, it } from "vitest";
import type { ConflictType } from "@/lib/scheduler/types";
import { conflictGuide, type GuideInput } from "./conflictGuide";

const base: GuideInput = {
  type: "OFF_OR_LEAVE_ON_REQUIRED_DAY",
  month: "2027-01",
  date: "2027-01-22",
  brand: { id: "brand-quill", name: "Quill Stationery" },
  employee: { id: "emp-sneha", name: "Sneha Iyer" },
  employeeStatus: "LEAVE",
  quickFixes: 5,
};
const hrefs = (input: Partial<GuideInput>): string[] =>
  conflictGuide({ ...base, ...input }).links.map((l) => l.href);

describe("conflictGuide", () => {
  it("a gap caused by leave links to the brand on that day, the leave, and the brand's rules", () => {
    expect(hrefs({})).toEqual([
      "/roster/brands/brand-quill?month=2027-01&day=2027-01-22",
      "/leaves?month=2027-01&q=Sneha%20Iyer",
      "/rules?month=2027-01&q=Quill%20Stationery",
    ]);
  });

  it("a gap caused by a weekly off has no leave link (a weekly off is planned, not entered)", () => {
    expect(hrefs({ employeeStatus: "WEEKLY_OFF" })).not.toContain(
      "/leaves?month=2027-01&q=Sneha%20Iyer",
    );
  });

  it("a gap nobody can cover says so instead of pointing at an empty list", () => {
    expect(conflictGuide({ ...base, quickFixes: 0 }).howToFix).toMatch(/Nobody is free/);
  });

  it("too many days in a row links to the person's roster on that day and to the company limit", () => {
    const stretch = { type: "TOO_MANY_CONSECUTIVE_DAYS" as const, brand: null };
    expect(hrefs(stretch)).toEqual([
      "/roster/employees/emp-sneha?month=2027-01&day=2027-01-22",
      "/rules?month=2027-01#company-rules",
    ]);
    expect(conflictGuide({ ...base, ...stretch }).howToFix).toMatch(/Give Sneha Iyer one day off/);
  });

  it("over capacity opens the person's cell for editing", () => {
    expect(hrefs({ type: "OVER_CAPACITY", brand: null })).toEqual([
      "/roster/employees/emp-sneha?month=2027-01&day=2027-01-22&edit=emp-sneha",
    ]);
  });

  it("every conflict type has advice, and every error type has at least one link", () => {
    const types: ConflictType[] = [
      "NO_COVERAGE",
      "UNDER_MIN_STAFF",
      "OFF_OR_LEAVE_ON_REQUIRED_DAY",
      "OVER_CAPACITY",
      "SHIFT_CLASH",
      "MULTI_BRAND_GAP",
      "WEEKLY_OFF_MISSING",
      "TOO_MANY_CONSECUTIVE_DAYS",
      "PREFERENCE_VIOLATED",
    ];
    for (const type of types) {
      const guide = conflictGuide({ ...base, type });
      expect(guide.howToFix.length).toBeGreaterThan(20);
      expect(guide.links.length).toBeGreaterThan(0);
    }
  });
});
