// [BACKEND · server action]
// What: The one entry point the chat panel calls: checks the input, works out who is asking (for
//       the per-visitor limit) and returns the assistant's answer or a friendly reason why not.
// Why:  Server actions are the only way the browser reaches the server (CLAUDE.md §5). Read only:
//       nothing is saved, so no page is refreshed.

"use server";

import { headers } from "next/headers";
import type { ActionResult } from "@/features/roster/actions";
import { askAssistant } from "@/server/services/assistantService";
import { RosterActionError } from "@/server/services/rosterService";
import { askAssistantSchema } from "./schema";

export async function askAssistantAction(input: unknown): Promise<ActionResult<string>> {
  const parsed = askAssistantSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Please ask a question of up to 500 characters." };
  }
  const { month, question, history } = parsed.data;
  // The visitor's IP address (set by Vercel), only to count their questions; never stored.
  const forwarded = (await headers()).get("x-forwarded-for");
  const visitor = forwarded?.split(",")[0]?.trim() || "unknown";
  try {
    return { ok: true, data: await askAssistant(month, history, question, visitor) };
  } catch (error) {
    if (error instanceof RosterActionError) return { ok: false, error: error.message };
    console.error("[assistant] question failed:", error);
    return { ok: false, error: "The assistant could not answer just now. Please try again." };
  }
}
