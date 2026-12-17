import { resetDemoData, test } from "./support";

// The live demo is public and anyone can change it, so every run starts from the seeded data.
test("reset demo data before the run", async ({ page }) => {
  await resetDemoData(page);
});
