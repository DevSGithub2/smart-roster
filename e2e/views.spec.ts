// [TEST · browser (Playwright)]
// What: Opens every roster view (E1–E5), the CSV export, dark mode and the not-found page.
// Why:  Checks each view shows the right people and data.

import { readFile } from "node:fs/promises";
import { DEMO, expect, test, visible } from "./support";

// The roster views (E1–E6) and page-wide features. Read-only: nothing here changes data.
// Views opened by clicking (not page.goto) leave the previous page hidden in the DOM: see visible().

// Each test opens a page like a user would, then checks what is visible. page.goto opens a URL;
// getByRole finds elements the way a screen reader would.
const COMPANY = `/roster?month=${DEMO.month}`;

test("E1: the company roster shows every employee on every day, with roles", async ({ page }) => {
  await page.goto(COMPANY);
  await expect(page.getByRole("heading", { name: "Company roster" })).toBeVisible();
  await expect(page.locator("button[data-date]")).toHaveCount(DEMO.employees * DEMO.days);
  await expect(page.locator('tr[data-name="Meera Nair"] th')).toHaveText("Meera Nair Pod lead");
  await expect(page.locator('tr[data-name="Arjun Mehta"] th')).toHaveText("Arjun Mehta Floater");
  await expect(page.locator('tr[data-name="Priya Sharma"] th')).toHaveText("Priya Sharma");
});

test("E2: a pod's roster names its lead and shows only its team", async ({ page }) => {
  await page.goto(COMPANY);
  await page.getByRole("link", { name: "Pod Alpha" }).click();
  await page.waitForURL(/\/roster\/pods\//);
  await expect(visible(page.getByText(/^Pod lead: Meera Nair · \d+ employees$/))).toBeVisible();
  await expect(visible(page.locator('tr[data-name="Priya Sharma"]'))).toHaveCount(1);
  // Aditya Joshi works in Pod Beta.
  await expect(visible(page.locator('tr[data-name="Aditya Joshi"]'))).toHaveCount(0);
});

test("E3: the view picker opens a brand's roster", async ({ page }) => {
  await page.goto(COMPANY);
  await page.getByRole("combobox", { name: "Roster view" }).click();
  await page.getByRole("option", { name: "Brand view" }).click();
  await page.waitForURL(/\/roster\/brands\//);
  await page.getByRole("combobox", { name: "Choose brand" }).click();
  await page.getByRole("option", { name: "Saffron Kitchen" }).click();
  await expect(page.getByRole("heading", { name: "Saffron Kitchen", exact: true })).toBeVisible();
  await expect(visible(page.getByText("Multi-employee brand (2) · CS, ACC"))).toBeVisible();
});

test("E4: a process's roster shows how many brands run it", async ({ page }) => {
  await page.goto(COMPANY);
  await page.getByRole("combobox", { name: "Roster view" }).click();
  await page.getByRole("option", { name: "Process view" }).click();
  await page.waitForURL(/\/roster\/processes\//);
  await page.getByRole("combobox", { name: "Choose process" }).click();
  await page.getByRole("option", { name: "NDR · Non-Delivery Report management" }).click();
  await expect(
    page.getByRole("heading", { name: "Non-Delivery Report management (NDR)" }),
  ).toBeVisible();
  await expect(visible(page.getByText(/^Run by \d+ brands?$/))).toBeVisible();
});

test("E5: an employee's roster names their role and pod", async ({ page }) => {
  await page.goto(COMPANY);
  await page.locator('tr[data-name="Meera Nair"]').getByRole("link").click();
  await page.waitForURL(/\/roster\/employees\//);
  await expect(
    visible(page.getByText(/^Pod lead · Pod Alpha · up to \d+ brand-processes a day$/)),
  ).toBeVisible();
});

test("Export CSV downloads one row per employee per day", async ({ page }) => {
  await page.goto(COMPANY);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Export CSV" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe(`roster-${DEMO.month}.csv`);
  const lines = (await readFile(await download.path(), "utf8")).trimEnd().split("\r\n");
  expect(lines).toHaveLength(1 + DEMO.employees * DEMO.days);
});

test("dark mode switches on and off", async ({ page }) => {
  await page.goto(COMPANY);
  const toggle = page.getByRole("button", { name: "Toggle dark mode" });
  await toggle.click();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  await toggle.click();
  await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
});

test("an unknown id shows the not-found page", async ({ page }) => {
  await page.goto(`/roster/brands/nope?month=${DEMO.month}`);
  await expect(page.getByText("This page could not be found")).toBeVisible();
});
