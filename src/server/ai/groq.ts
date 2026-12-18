// [BACKEND · external API client (server only)]
// What: Sends chat messages to Groq's API and returns the answer text.
// Why:  "AI suggestion" on the Overview (PDF §6, optional). Groq was chosen because it has a free
//       tier (Dev's choice, 18 Dec 2026). Its API is OpenAI-compatible, so plain fetch is enough: no
//       extra library. The key is read on the server only and never reaches the browser.

import "server-only";
import type { ChatMessage } from "@/lib/ai/explainConflict";
import { serverEnv } from "@/server/env";

const ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
/** Used when GROQ_MODEL is not set. Any chat model from console.groq.com/docs/models works. */
export const DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile";

/** Why the AI could not answer, in words the manager can act on. */
export class AiUnavailableError extends Error {}

/** Asks Groq and returns its answer. Throws AiUnavailableError with a friendly reason on failure. */
export async function askGroq(messages: ChatMessage[]): Promise<string> {
  const { GROQ_API_KEY, GROQ_MODEL } = serverEnv();
  if (!GROQ_API_KEY) {
    throw new AiUnavailableError(
      "AI suggestions are not set up yet: add GROQ_API_KEY in the server's environment variables.",
    );
  }
  // A short, low-temperature answer: we want a steady recommendation, not creativity. The request
  // gives up after 15 seconds so the button never hangs.
  let response: Response;
  try {
    response = await fetch(ENDPOINT, {
      method: "POST",
      headers: { Authorization: `Bearer ${GROQ_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: GROQ_MODEL || DEFAULT_GROQ_MODEL,
        messages,
        temperature: 0.2,
        max_tokens: 300,
      }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    console.error("[ai] Groq request failed:", error);
    throw new AiUnavailableError("The AI service did not answer. Please try again in a moment.");
  }
  // Groq answers 429 when the free quota for the minute or day is used up.
  if (response.status === 429) {
    throw new AiUnavailableError("The free AI quota is used up for now. Try again in a minute.");
  }
  if (!response.ok) {
    // The status and body go to the server log only; the manager sees a plain sentence.
    console.error("[ai] Groq error", response.status, (await response.text()).slice(0, 500));
    throw new AiUnavailableError("The AI service returned an error. Please try again later.");
  }
  const body = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const text = body.choices?.[0]?.message?.content?.trim();
  if (!text) throw new AiUnavailableError("The AI gave an empty answer. Please try again.");
  return text;
}
