// [TEST · browser (Playwright)]
// What: Shared pieces of the browser tests: known demo facts, a guard that fails a test on any
//       console error, and repeated UI steps.
// Why:  Keeps the test files short and consistent.

import { test as base, expect, type Locator, type Page } from "@playwright/test";

// Shared pieces of the browser tests: the demo facts they check against, a console-error guard,
// and the few UI steps several tests repeat.

// Facts about the seeded demo month that the tests check against.
/** Facts about the seeded demo month, the data "Reset demo data" restores. Update with the seed. */
export const DEMO = {
  month: "2027-01",
  monthName: "January 2027",
  /** A month with no roster, to see the empty state. */
  emptyMonth: "2027-09",
  employees: 32,
  days: 31,
  cleanCoverage: "941 of 946 required days fully staffed",
} as const;

/**
 * Every test also fails if its page logged a console error or threw: a broken page can still
 * show enough to pass the visible checks.
 */
export const test = base.extend({
  // Named `provide`, not Playwright's usual `use`, so the React hooks lint rule does not mistake
  // it for React's use().
  page: async ({ page }, provide) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(error.message));
    await provide(page);
    expect(errors, "errors in the browser console").toEqual([]);
  },
});

export { expect };

/**
 * After a client-side navigation, Next.js (Cache Components) keeps the page you came from in the
 * DOM, hidden with display: none, so going back is instant. Checks that count elements or read
 * text must skip those hidden copies.
 */
export const visible = (locator: Locator): Locator => locator.filter({ visible: true });

/** The toast whose text matches. */
export const toast = (page: Page, text: string | RegExp): Locator =>
  page.locator("[data-sonner-toast]").filter({ hasText: text }).first();

/** Waits until the page's streamed content has replaced its loading skeletons. */
export async function waitForContent(page: Page): Promise<void> {
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expect(page.locator("[aria-busy=true]")).toHaveCount(0);
}

/** Presses "Reset demo data" on the Overview and checks the seeded month is back. */
export async function resetDemoData(page: Page): Promise<void> {
  await page.goto(`/?month=${DEMO.month}`);
  await page.getByRole("button", { name: "Reset demo data" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Reset", exact: true }).click();
  // Re-seeding every table and regenerating the month takes several seconds.
  await expect(toast(page, "Demo data restored")).toBeVisible({ timeout: 90_000 });
  await expect(page.getByText(DEMO.cleanCoverage).first()).toBeVisible();
  await expect(page.getByText("Draft", { exact: true }).first()).toBeVisible();
}
