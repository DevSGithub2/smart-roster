// [TEST · browser (Playwright)]
// What: Runs first: presses Reset demo data.
// Why:  The live demo is public, so every test run starts from the same seeded data.

import { resetDemoData, test } from "./support";

// The live demo is public and anyone can change it, so every run starts from the seeded data.
test("reset demo data before the run", async ({ page }) => {
  await resetDemoData(page);
});
