// [TEST · browser]
// What: The roster assistant from a manager's side: the Ask button opens the chat on any page, a
//       suggested question is sent, and an answer (or a plain reason why not, such as no AI key
//       locally or a used-up free quota) appears; a too-long question can't be typed.
// Why:  PDF §6 AI-assisted explanations. The AI's wording can't be tested, but the chat must
//       always respond and never leave the manager waiting.

import { DEMO, expect, test } from "./support";

test("the assistant answers a question about the month, or says why not", async ({ page }) => {
  await page.goto(`/roster?month=${DEMO.month}`);
  await page.getByRole("button", { name: "Ask the roster assistant" }).click();
  const chat = page.getByRole("dialog", { name: "Roster assistant" });
  await expect(chat.getByText("Try one of these:")).toBeVisible();
  await chat.getByRole("button", { name: /Who is off on 20 Jan/ }).click();
  await expect(
    chat
      .getByRole("region", { name: "Assistant answer" })
      .or(
        chat.getByText(
          /not set up yet|quota is used up|wait a minute|could not answer|returned an error/,
        ),
      ),
  ).toBeVisible({ timeout: 30_000 });
  // The question box holds at most 500 characters.
  await chat.getByRole("textbox", { name: "Your question" }).fill("x".repeat(600));
  await expect(chat.getByRole("textbox", { name: "Your question" })).toHaveValue("x".repeat(500));
  // Clearing the chat brings the suggestions back.
  await chat.getByRole("button", { name: "Clear the chat" }).click();
  await expect(chat.getByText("Try one of these:")).toBeVisible();
});
