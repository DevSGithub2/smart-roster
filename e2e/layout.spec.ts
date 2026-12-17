// [TEST · browser (Playwright)]
// What: Checks every page fits screens from 360 px (phone) to 1440 px (desktop) without scrolling
//       sideways.
// Why:  The app must be responsive (CLAUDE.md §12).

import type { Page } from "@playwright/test";
import { DEMO, expect, test, waitForContent } from "./support";

// Every page must fit a phone: when a page scrolls sideways, the roster's actions slide off-screen.
// Read-only.

// Phone, large phone, tablet and desktop widths, and the pages checked at each.
const WIDTHS = [360, 390, 768, 1440];
const PAGES = [
  `/?month=${DEMO.month}`,
  `/?month=${DEMO.emptyMonth}`,
  `/roster?month=${DEMO.month}`,
  "/employees",
  "/brands",
  "/processes",
  "/pods",
  "/rules",
  "/leaves",
  "/holidays",
];

// How many pixels wider than the window the page is (0 = it fits).
const sidewaysScroll = (page: Page): Promise<number> =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Loads once, then narrows the window: the layout is CSS, so it responds to the resize. */
async function expectFitsEveryWidth(page: Page): Promise<void> {
  await waitForContent(page);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await expect
      .poll(() => sidewaysScroll(page), { message: `sideways scroll at ${width}px` })
      .toBe(0);
  }
}

for (const path of PAGES) {
  test(`${path} fits 360–1440 px without scrolling sideways`, async ({ page }) => {
    await page.goto(path);
    await expectFitsEveryWidth(page);
  });
}

test("an employee's roster fits 360–1440 px without scrolling sideways", async ({ page }) => {
  await page.goto(`/roster?month=${DEMO.month}`);
  await page.locator('tr[data-name="Priya Sharma"]').getByRole("link").click();
  await page.waitForURL(/\/roster\/employees\//);
  await expectFitsEveryWidth(page);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("the header fits and the menu opens and navigates", async ({ page }) => {
    await page.goto(`/?month=${DEMO.month}`);
    await waitForContent(page);
    expect(await sidewaysScroll(page)).toBe(0);
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("dialog").getByRole("link", { name: "Roster", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Company roster" })).toBeVisible();
    expect(await sidewaysScroll(page)).toBe(0);
  });
});
