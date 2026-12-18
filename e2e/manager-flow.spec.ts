// [TEST · browser (Playwright)]
// What: Clicks through the manager's month in a real browser: generate, validate, fix a gap (F1),
//       edit a cell (E7), add a late leave (F3), publish.
// Why:  Proves the whole app works together: browser, server and database.

import type { Locator, Page } from "@playwright/test";
import { DEMO, expect, test, toast } from "./support";

// The operations manager's month, end to end, against the real database: generate, fix a gap,
// edit the roster, absorb a late leave, publish. Each step builds on the data the previous one
// left, so they run in order and stop at the first failure (teardown restores the demo anyway).
test.describe.configure({ mode: "serial" });

// Each test clicks through the real app like a manager would and checks the toasts, grid and
// conflict list that come back.
const OVERVIEW = `/?month=${DEMO.month}`;

test("C1/R6: Generate builds the draft and Validate re-checks it", async ({ page }) => {
  await page.goto(OVERVIEW);
  await page.getByRole("button", { name: `Generate roster for ${DEMO.monthName}` }).click();
  await expect(toast(page, `Draft roster for ${DEMO.monthName} generated`)).toContainText(
    "99.4% of required days covered",
  );
  await page.getByRole("button", { name: `Validate roster for ${DEMO.monthName}` }).click();
  await expect(toast(page, "Roster re-checked")).toContainText("No change since the last check");
  // Both actions are recorded in the notification history (the bell's unread badge). Opening the
  // list leaves them unread; "Mark all read" clears the badge.
  const bell = page.getByRole("button", { name: /^Notifications, \d+ unread$/ });
  await bell.click();
  await expect(
    page.getByRole("menuitem", { name: /^Mark as read: Roster re-checked/ }).first(),
  ).toBeVisible();
  await page.getByRole("menuitem", { name: "Mark all read" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Notifications", exact: true })).toBeVisible();
});

test("F1: assigning a suggested backup closes a single-resource brand's gap", async ({ page }) => {
  await page.goto(OVERVIEW);
  // Inkwell Books has one employee and runs every day, so on Tanvi's weekly off nobody covers CS.
  // (Her off is Wednesday the 6th: Sunday the 10th would be a 10th day in a row.)
  const gap = page
    .locator("li")
    .filter({ hasText: "Inkwell Books · CS needs 1 person on Wed 6 Jan" })
    .first();
  await gap.getByText(/Fix it: choose who covers/).click();
  await gap.getByRole("button", { name: "Assign Lakshmi Pillai to Inkwell Books · CS" }).click();
  await expect(toast(page, "Lakshmi Pillai now covers Inkwell Books · CS")).toContainText(
    "1 conflict resolved, 0 new",
  );
  await expect(page.getByText("942 of 946 required days fully staffed").first()).toBeVisible();
});

test("E7: editing a cell re-checks the roster and reports the impact", async ({ page }) => {
  await page.goto(`/roster?month=${DEMO.month}`);
  const cell = page.locator('tr[data-name="Priya Sharma"] button[data-date="2027-01-05"]');
  await cell.click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByText("Edit Priya Sharma")).toBeVisible();
  // Priya alone covers Lumen Skincare, so giving Priya a day off must open new gaps.
  await sheet.getByLabel("Weekly off").check();
  await sheet.getByRole("button", { name: "Save and re-check" }).click();
  await expect(toast(page, "caused new conflicts")).toBeVisible();
  await expect(sheet).toBeHidden();
  await expect(cell).toContainText("Off");
});

test("E7: a page opened before another manager's edit is refused, then works after a reload", async ({
  page,
}) => {
  const cellOn = (target: Page): Locator =>
    target.locator('tr[data-name="Priya Sharma"] button[data-date="2027-01-06"]');
  const markOff = async (target: Page): Promise<Locator> => {
    await cellOn(target).click();
    const sheet = target.getByRole("dialog");
    await sheet.getByLabel("Weekly off").check();
    await sheet.getByRole("button", { name: "Save and re-check" }).click();
    return sheet;
  };

  // Two managers open the same roster. The second one saves an edit first.
  await page.goto(`/roster?month=${DEMO.month}`);
  const other = await page.context().newPage();
  await other.goto(`/roster?month=${DEMO.month}`);
  await markOff(other);
  await expect(toast(other, "caused new conflicts")).toBeVisible();
  await other.close();

  // The first manager's page is now out of date: the edit is refused, nothing is overwritten, and
  // the panel stays open.
  const sheet = await markOff(page);
  await expect(toast(page, "changed by someone else")).toBeVisible();
  await expect(sheet).toBeVisible();

  // After a reload the page carries the new version, so the same edit goes through.
  await page.reload();
  await markOff(page);
  await expect(toast(page, "Priya Sharma · Wed 6 Jan updated")).toBeVisible();
  await expect(cellOn(page)).toContainText("Off");
});

test("F3: a late leave is checked at once, and a rejected save keeps the input", async ({
  page,
}) => {
  await page.goto("/leaves");
  await page.getByRole("button", { name: "Add leave" }).click();
  const sheet = page.getByRole("dialog");
  const employee = sheet.locator("#field-employee_id");
  const start = sheet.locator("#field-start_date");
  const end = sheet.locator("#field-end_date");
  await employee.click();
  await sheet.getByRole("option", { name: "Priya Sharma" }).click();
  await start.fill("2027-01-20");
  await end.fill("2027-01-19");
  await sheet.getByRole("button", { name: "Add", exact: true }).click();
  await expect(sheet.getByRole("alert")).toContainText("The leave ends before it starts.");
  // The server said no: what the manager typed must still be there to correct.
  await expect(employee.locator("option:checked")).toHaveText("Priya Sharma");
  await expect(start).toHaveValue("2027-01-20");
  await expect(end).toHaveValue("2027-01-19");

  await end.fill("2027-01-20");
  await sheet.getByRole("button", { name: "Add", exact: true }).click();
  await expect(toast(page, "Added. The roster has been re-checked.")).toBeVisible();
  await expect(sheet).toBeHidden();

  // Nothing regenerated: the Overview already shows the gap the leave opens.
  await page.goto(OVERVIEW);
  await expect(page.getByText(/Data changed since the last saved check/)).toBeVisible();
  await expect(
    page
      .locator("li")
      .filter({ hasText: "Lumen Skincare · CS needs 1 person on Wed 20 Jan" })
      .first(),
  ).toBeVisible();
  // The grid shows the leave at once, not the "working" cell saved before it was approved.
  await page.goto(`/roster?month=${DEMO.month}`);
  await expect(
    page.locator('tr[data-name="Priya Sharma"] button[data-date="2027-01-20"]'),
  ).toHaveAttribute("data-status", "LEAVE");
});

test("F3: a person on approved leave cannot be set to work that day", async ({ page }) => {
  await page.goto(`/roster?month=${DEMO.month}`);
  const cell = page.locator('tr[data-name="Priya Sharma"] button[data-date="2027-01-20"]');
  await expect(cell).toHaveAttribute("data-status", "LEAVE");
  await cell.click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Working").check();
  await sheet.getByRole("button", { name: "Save and re-check" }).click();
  // The server says why, instead of saving an edit that would have no effect.
  await expect(toast(page, "Priya Sharma has approved leave on Wed 20 Jan")).toBeVisible();
  await expect(sheet).toBeVisible();
  await expect(cell).toHaveAttribute("data-status", "LEAVE");
});

test("F3: removing the leave re-checks the roster again", async ({ page }) => {
  await page.goto("/leaves");
  const remove = page.getByRole("button", { name: "Remove Priya Sharma's leave from 2027-01-20" });
  await remove.click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Remove", exact: true }).click();
  await expect(toast(page, "Removed. The roster has been re-checked.")).toBeVisible();
  await expect(remove).toHaveCount(0);
});

test("A5: a row edited in a management table is saved", async ({ page }) => {
  await page.goto("/holidays");
  const rename = async (from: string, to: string): Promise<void> => {
    await page
      .getByRole("row")
      .filter({ hasText: from })
      .getByRole("button", { name: "Edit public holiday" })
      .click();
    const sheet = page.getByRole("dialog");
    await sheet.locator("#field-name").fill(to);
    await sheet.getByRole("button", { name: "Save", exact: true }).click();
    await expect(sheet).toBeHidden();
    await expect(page.getByRole("cell", { name: to, exact: true })).toBeVisible();
  };
  await rename("Republic Day", "Republic Day (renamed)");
  await rename("Republic Day (renamed)", "Republic Day");
});

test("D8: publishing with open errors needs explicit confirmation", async ({ page }) => {
  await page.goto(OVERVIEW);
  await page.getByRole("button", { name: `Publish roster for ${DEMO.monthName}` }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog.getByText(/Publish with \d+ open errors?\?/)).toBeVisible();
  await dialog.getByRole("button", { name: "Publish anyway" }).click();
  await expect(toast(page, /Published with \d+ open error/)).toBeVisible();
  await expect(page.getByText("Published with errors").first()).toBeVisible();
});

test("E9: the limit on days in a row is changed on the Rules page and the roster is re-checked", async ({
  page,
}) => {
  // With the default of 6 the demo month has one stretch over the limit; a limit of 2 makes many.
  await page.goto("/rules");
  await expect(page.getByText("Most days in a row anyone may work:")).toContainText("6");
  await page.getByRole("button", { name: "Edit working-time limit" }).click();
  const sheet = page.getByRole("dialog");
  // The browser itself holds the box to 2–14; the server re-checks the same range (unit-tested).
  await expect(sheet.locator("#field-max_consecutive_work_days")).toHaveAttribute("max", "14");
  await sheet.locator("#field-max_consecutive_work_days").fill("2");
  await sheet.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    toast(page, "Saved. The roster has been re-checked against the new limit."),
  ).toBeVisible();
  await expect(sheet).toBeHidden();
  await expect(page.getByText("Most days in a row anyone may work:")).toContainText("2");

  // Nothing regenerated: the saved roster is re-checked against the new limit when the page loads.
  await page.goto(OVERVIEW);
  await expect(page.getByText(/days in a row .*, over the limit of 2\./).first()).toBeVisible();

  // Put the default back, so the tests after this one see the usual demo.
  await page.goto("/rules");
  await page.getByRole("button", { name: "Edit working-time limit" }).click();
  await page.getByRole("dialog").locator("#field-max_consecutive_work_days").fill("6");
  await page.getByRole("dialog").getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Most days in a row anyone may work:")).toContainText("6");
});
