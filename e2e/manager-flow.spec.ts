// [TEST · browser (Playwright)]
// What: Clicks through the manager's month in a real browser: generate, validate, fix a gap (F1),
//       edit a cell (E7), add a late leave (F3), publish.
// Why:  Proves the whole app works together: browser, server and database.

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
  // Inkwell Books has one employee and runs every day, so on Tanvi's Sunday off nobody covers CS.
  const gap = page
    .locator("li")
    .filter({ hasText: "Inkwell Books · CS needs 1 person on Sun 10 Jan" })
    .first();
  await gap.getByText(/Fix it: choose who covers/).click();
  await gap.getByRole("button", { name: "Assign Sameer Desai to Inkwell Books · CS" }).click();
  await expect(toast(page, "Sameer Desai now covers Inkwell Books · CS")).toContainText(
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

test("F3: a late leave is checked at once, and a rejected save keeps the input", async ({
  page,
}) => {
  await page.goto("/leaves");
  await page.getByRole("button", { name: "Add leave" }).click();
  const sheet = page.getByRole("dialog");
  const employee = sheet.locator("#field-employee_id");
  const start = sheet.locator("#field-start_date");
  const end = sheet.locator("#field-end_date");
  await employee.selectOption({ label: "Priya Sharma" });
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
