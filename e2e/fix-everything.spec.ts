// [TEST · browser (Playwright)]
// What: Simulates a manager's month from the freshly reset demo: follows the links on each error to
//       the right page, fixes every red error from the Overview (cover gaps with Assign, Nikhil
//       Verma's 8 days in a row with Give day off), publishes a clean roster, then absorbs a late
//       leave and fixes that too, and cancels a leave to check the person is freed again. Also
//       checks the search box on the Manage pages and the Guide.
// Why:  Proves no error is a dead end: every one can be fixed in the app, the roster really changes,
//       and a valid roster publishes without the "Publish anyway" warning.

import type { Locator, Page } from "@playwright/test";
import { DEMO, expect, resetDemoData, test, toast, visible, waitForContent } from "./support";

// Each step builds on the data the step before left, so they run in order. Afterwards the demo is
// reset, so the other test files start from the seeded month (99.4%, 6 errors) as they expect.
test.describe.configure({ mode: "serial" });
test.afterAll(async ({ browser }) => {
  const page = await browser.newPage();
  await resetDemoData(page);
  await page.close();
});

const OVERVIEW = `/?month=${DEMO.month}`;

/** The conflict on the Overview whose text matches (the outer list item, not one inside it). */
const conflict = (page: Page, text: string | RegExp): Locator =>
  visible(page.locator("li").filter({ hasText: text })).first();

/** Opens the cover options of a gap and assigns the first person suggested. */
async function assignFirst(page: Page, text: string): Promise<void> {
  const gap = conflict(page, text);
  await gap.getByText(/Fix it: choose who covers/).click();
  await gap
    .getByRole("button", { name: /^Assign / })
    .first()
    .click();
  await expect(toast(page, /now covers/)).toContainText("1 conflict resolved, 0 new");
  await expect(gap).toBeHidden();
}

test("each error says how to fix it and links to the right page", async ({ page }) => {
  await page.goto(OVERVIEW);
  const quill = conflict(page, "Quill Stationery · CS needs 1 person on Fri 22 Jan");
  await expect(quill.getByText("How to fix:")).toBeVisible();
  // The gap is caused by Sneha's leave: the link opens the Leaves page already searched for Sneha.
  await quill.getByRole("link", { name: "See Sneha Iyer's time off" }).click();
  await expect(visible(page.getByRole("searchbox", { name: /Search Leaves/ }))).toHaveValue(
    "Sneha Iyer",
  );
  await expect(visible(page.getByText(/^Showing \d+ of \d+$/)).first()).toBeVisible();

  // "See … on this day" opens the brand's roster with that day highlighted.
  await page.goto(OVERVIEW);
  await conflict(page, "Quill Stationery · CS needs 1 person on Fri 22 Jan")
    .getByRole("link", { name: "See Quill Stationery on this day" })
    .click();
  await expect(visible(page.getByRole("status")).filter({ hasText: "Fri 22 Jan" })).toContainText(
    "is highlighted in the grid",
  );

  // "Add a permanent backup" opens Coverage rules searched for the brand.
  await page.goto(OVERVIEW);
  await conflict(page, "Inkwell Books · CS needs 1 person on Wed 6 Jan")
    .getByRole("link", { name: "Add a permanent backup for Inkwell Books" })
    .click();
  const search = visible(page.getByRole("searchbox", { name: /Search Assignments/ }));
  await expect(search).toHaveValue("Inkwell Books");
  await expect(
    visible(page.locator("tr").filter({ hasText: "Tanvi Kulkarni" })).first(),
  ).toBeVisible();
});

// The optional AI help sits in each error's How to fix box. Without GROQ_API_KEY (a local run) it
// says it isn't set up; with it, Groq's answer appears, labelled as AI. Either way it changes
// nothing in the roster.
test("each error has an AI suggestion button that answers or says why not", async ({ page }) => {
  await page.goto(OVERVIEW);
  const first = conflict(page, "Inkwell Books · CS needs 1 person on Wed 6 Jan");
  await first.getByRole("button", { name: "AI suggestion" }).click();
  await expect(
    first
      .getByRole("region", { name: "AI suggestion" })
      .or(
        first.getByText(
          /not set up yet|quota is used up|did not answer|returned an error|wait a minute/,
        ),
      ),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/6 errors/).first()).toBeVisible();
});

test("every error on the Overview can be fixed from the Overview", async ({ page }) => {
  await page.goto(OVERVIEW);
  await expect(page.getByText(DEMO.cleanCoverage).first()).toBeVisible();
  // The four Inkwell Books weekly-off gaps and Quill Stationery on Sneha's leave: assign cover.
  for (const day of ["Wed 6 Jan", "Wed 13 Jan", "Wed 20 Jan", "Tue 26 Jan"]) {
    await assignFirst(page, `Inkwell Books · CS needs 1 person on ${day}`);
  }
  await assignFirst(page, "Quill Stationery · CS needs 1 person on Fri 22 Jan");

  // Nikhil Verma: 8 days in a row. The fix gives Nikhil a day off with someone covering that work.
  const stretch = conflict(page, /Nikhil Verma works 8 days in a row/);
  await expect(stretch.getByText(/one day off in this stretch/)).toBeVisible();
  // The days that work are found when the panel is opened.
  await stretch.getByText("Fix it: choose a day off for Nikhil Verma").click();
  await stretch
    .getByRole("button", { name: /^Give Nikhil Verma .* off$/ })
    .first()
    .click();
  await expect(toast(page, /Nikhil Verma now has .* off/)).toContainText("0 new");

  // Nothing red is left, and every required day is staffed.
  await expect(page.getByText(/No errors: every required day is covered/)).toBeVisible();
  await expect(page.getByText("946 of 946 required days fully staffed").first()).toBeVisible();
});

test("the fixes are in the roster itself", async ({ page }) => {
  // Nikhil's stretch (Sat 2 – Sat 9 Jan) is now broken by a weekly off inside it: any day from
  // Sun 3 to Fri 8 leaves two runs of 6 days or fewer.
  await page.goto(`/roster?month=${DEMO.month}`);
  await waitForContent(page);
  const row = visible(page.locator('tr[data-name="Nikhil Verma"]'));
  const offs = row.locator('button[data-status="WEEKLY_OFF"]');
  const firstWeek = [
    "2027-01-03",
    "2027-01-04",
    "2027-01-05",
    "2027-01-06",
    "2027-01-07",
    "2027-01-08",
  ];
  const dates = await offs.evaluateAll((cells) => cells.map((c) => c.getAttribute("data-date")));
  expect(dates.some((d) => d !== null && firstWeek.includes(d))).toBe(true);
});

test("a roster with no errors publishes straight away, without a warning", async ({ page }) => {
  await page.goto(OVERVIEW);
  await page.getByRole("button", { name: `Publish roster for ${DEMO.monthName}` }).click();
  await expect(toast(page, `Roster for ${DEMO.monthName} published`)).toBeVisible();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(page.getByText("Published", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Published with errors")).toHaveCount(0);
});

test("a late leave is flagged at once and fixed from the Overview", async ({ page }) => {
  await page.goto(`/leaves?month=${DEMO.month}`);
  await page.getByRole("button", { name: "Add leave" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.locator("#field-employee_id").click();
  await sheet.getByRole("option", { name: "Priya Sharma" }).click();
  await sheet.locator("#field-start_date").fill("2027-01-20");
  await sheet.locator("#field-end_date").fill("2027-01-20");
  await sheet.getByRole("button", { name: "Add", exact: true }).click();
  await expect(toast(page, "Added. The roster has been re-checked.")).toBeVisible();

  // No regeneration: the Overview shows Lumen Skincare's two new gaps; assign cover for both.
  await page.goto(OVERVIEW);
  await assignFirst(page, "Lumen Skincare · ACC needs 1 person on Wed 20 Jan");
  await assignFirst(page, "Lumen Skincare · CS needs 1 person on Wed 20 Jan");
  await expect(page.getByText(/No errors: every required day is covered/)).toBeVisible();
});

// PDF §3F "approved leaves may change": deleting Priya Sharma's 18–19 Jan leave frees Priya in the
// saved roster at once (no regeneration), and the long stretch that follows is flagged with its fix
// (8 days here, 12–19 Jan, because the late leave above already gives Priya 20 Jan off).
test("a cancelled leave frees the person again and the stretch it causes is flagged", async ({
  page,
}) => {
  await page.goto(`/leaves?month=${DEMO.month}&q=Priya`);
  await visible(
    page.getByRole("button", { name: "Remove Priya Sharma's leave from 2027-01-18" }),
  ).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Remove" }).click();
  await expect(toast(page, /./)).toBeVisible();

  await page.goto(`/roster?month=${DEMO.month}`);
  await waitForContent(page);
  const cell = page.locator('tr[data-name="Priya Sharma"] button[data-date="2027-01-18"]');
  await expect(cell).toHaveAttribute("data-status", "WORK");

  await page.goto(OVERVIEW);
  const stretch = conflict(page, /Priya Sharma works \d+ days in a row/);
  await expect(stretch.getByText(/Fix it: choose a day off for Priya Sharma/)).toBeVisible();
});

test("the search box finds rows on a Manage page", async ({ page }) => {
  await page.goto(`/employees?month=${DEMO.month}`);
  const search = visible(page.getByRole("searchbox", { name: /Search Employees/ }));
  await search.fill("nikhil");
  await expect(visible(page.getByText(`Showing 1 of ${DEMO.employees}`))).toBeVisible();
  await search.fill("zzzz");
  await expect(visible(page.getByText(/No employees match/))).toBeVisible();
  await visible(page.getByRole("button", { name: "Clear" })).click();
  await expect(search).toHaveValue("");
});

test("a fix link can open a person's day for editing", async ({ page }) => {
  await page.goto(`/roster?month=${DEMO.month}`);
  await waitForContent(page);
  const id = await page.locator('tr[data-name="Nikhil Verma"]').getAttribute("data-emp");
  await page.goto(`/roster/employees/${id}?month=${DEMO.month}&day=2027-01-12&edit=${id}`);
  await expect(page.getByRole("dialog").getByText("Edit Nikhil Verma")).toBeVisible();
});

test("the Guide explains the app and links to every tour stop", async ({ page }) => {
  await page.goto("/guide");
  await expect(page.getByRole("heading", { name: "The idea in one picture" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /5-minute tour/ })).toBeVisible();
  await page.getByRole("link", { name: "Kora Activewear" }).click();
  await expect(page.getByRole("heading", { name: /Kora Activewear/ }).first()).toBeVisible();
});

test("Fix all shows its plan first, then clears every error in one go", async ({ page }) => {
  await resetDemoData(page);
  await page.goto(OVERVIEW);
  await expect(page.getByText(/6 to fix:/)).toBeVisible();
  await page.getByRole("button", { name: "Fix all", exact: true }).click();
  // The plan: every change in words, and nothing saved yet.
  const plan = page.getByRole("alertdialog");
  await expect(plan.getByRole("heading", { name: "Fix all 6 errors?" })).toBeVisible();
  await expect(plan.getByText(/covers Inkwell Books · CS/).first()).toBeVisible();
  await expect(plan.getByText(/Nikhil Verma gets the day off/)).toBeVisible();
  await plan.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText(/6 to fix:/)).toBeVisible();
  // Confirmed: all six are fixed and nothing new went red.
  await page.getByRole("button", { name: "Fix all", exact: true }).click();
  await page.getByRole("button", { name: "Apply 6 fixes" }).click();
  await expect(toast(page, "Fixed all 6 errors")).toBeVisible();
  await expect(page.getByText(/No errors: every required day is covered/)).toBeVisible();
});
