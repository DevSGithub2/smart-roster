import { resetDemoData, test } from "./support";

// Runs after all other tests, passed or failed, so the public demo is left as it was seeded.
test("restore demo data after the run", async ({ page }) => {
  await resetDemoData(page);
});
