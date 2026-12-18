// [BACKEND · external API client (server only)]
// What: Sends chat messages to Groq's API and returns the answer text, trying once more after a
//       passing failure (timeout, no connection, Groq server error). If the model it asks for
//       doesn't exist (any more) for this key, it asks Groq which models the key can use, picks a
//       suitable chat model, remembers it, and tries once more.
// Why:  "AI suggestion" on the Overview (PDF §6, optional). Groq was chosen because it has a free
//       tier (Dev's choice, 18 Dec 2026). Its API is OpenAI-compatible, so plain fetch is enough: no
//       extra library. The key is read on the server only and never reaches the browser. Groq
//       retires models from time to time (the first default, llama-3.3-70b-versatile, was refused
//       on the live site), so the app heals itself instead of breaking until someone notices.

import "server-only";
import type { ChatMessage } from "@/lib/ai/explainConflict";
import { serverEnv } from "@/server/env";

const API = "https://api.groq.com/openai/v1";
/** Tried first when GROQ_MODEL is not set; if Groq refuses it, a model from the key's list is used. */
export const DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile";

// Preferred chat models, best first: plain chat models answer straight away; the GPT-OSS ones
// reason first, so they get a low reasoning effort and more room for tokens (see `post`).
const PREFERRED = [
  "llama-3.3-70b-versatile",
  "llama-3.1-8b-instant",
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
];
// Models in the list that are not for chat (speech, safety filters, tools).
const NOT_CHAT = /whisper|guard|tts|orpheus|playai|compound|distil|prompt/i;

/** Why the AI could not answer, in words the manager can act on. */
export class AiUnavailableError extends Error {}

// The model found to work after a refusal, kept for the life of this server instance.
let workingModel: string | null = null;

/** Picks a chat model from the ids a key can use: a preferred one if present, else any chat model. */
export function pickChatModel(ids: string[]): string | null {
  return (
    PREFERRED.find((id) => ids.includes(id)) ??
    [...ids].sort().find((id) => !NOT_CHAT.test(id)) ??
    null
  );
}

/** Throws a friendly AiUnavailableError when no Groq key is set (checked before any rate limit). */
export function requireGroqKey(): string {
  const { GROQ_API_KEY } = serverEnv();
  if (!GROQ_API_KEY) {
    throw new AiUnavailableError(
      "AI suggestions are not set up yet: add GROQ_API_KEY in the server's environment variables.",
    );
  }
  return GROQ_API_KEY;
}

/** Asks Groq and returns its answer. Throws AiUnavailableError with a friendly reason on failure. */
export async function askGroq(messages: ChatMessage[]): Promise<string> {
  const GROQ_API_KEY = requireGroqKey();
  const { GROQ_MODEL } = serverEnv();
  let model = workingModel ?? (GROQ_MODEL || DEFAULT_GROQ_MODEL);
  let response = await post(GROQ_API_KEY, model, messages);

  // The model is gone or not allowed for this key: pick one the key can use and try once more.
  if (response.status === 404 || response.status === 400) {
    const reason = await response.text();
    if (!/model_not_found|model_decommissioned|does not exist|decommissioned/i.test(reason)) {
      console.error("[ai] Groq error", response.status, reason.slice(0, 500));
      throw new AiUnavailableError("The AI service returned an error. Please try again later.");
    }
    const fallback = pickChatModel(await availableModels(GROQ_API_KEY));
    if (!fallback || fallback === model) {
      console.error("[ai] Groq has no usable chat model for this key:", reason.slice(0, 300));
      throw new AiUnavailableError(
        "The AI model isn't available. Set GROQ_MODEL to a Groq chat model.",
      );
    }
    console.warn(`[ai] Groq refused model ${model}; using ${fallback} instead.`);
    model = fallback;
    workingModel = fallback;
    response = await post(GROQ_API_KEY, model, messages);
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

// How long to wait before the one automatic retry (Groq's brief hiccups usually pass in a moment).
export const RETRY_DELAY_MS = 700;
// Each attempt gives up after this long; two attempts plus the wait stay well under half a minute.
const ATTEMPT_TIMEOUT_MS = 12_000;

// One chat request, tried a second time if the first fails for a passing reason: no answer in time,
// no connection, or a server error at Groq (5xx). A refusal (4xx, incl. 429 for the quota) is
// returned at once: trying again would not help and would use more of the quota. A short,
// low-temperature answer: we want a steady recommendation, not creativity.
async function post(key: string, model: string, messages: ChatMessage[]): Promise<Response> {
  const reasons = model.startsWith("openai/gpt-oss");
  const send = (): Promise<Response> =>
    fetch(`${API}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.2,
        // Reasoning models think before answering; that thinking counts toward the token limit.
        max_tokens: reasons ? 1200 : 300,
        ...(reasons ? { reasoning_effort: "low" } : {}),
      }),
      signal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
    });

  for (let attempt = 1; ; attempt++) {
    const last = attempt === 2;
    try {
      const response = await send();
      if (response.status < 500 || last) return response;
      console.warn(`[ai] Groq server error ${response.status}; trying once more.`);
    } catch (error) {
      if (last) {
        console.error("[ai] Groq request failed twice:", error);
        throw new AiUnavailableError(
          "The AI service did not answer. Please try again in a moment.",
        );
      }
      console.warn("[ai] Groq request failed; trying once more:", error);
    }
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
  }
}

// The model ids this key may use (Groq's list endpoint). Empty if the list can't be read.
async function availableModels(key: string): Promise<string[]> {
  try {
    const response = await fetch(`${API}/models`, {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return [];
    const body = (await response.json()) as { data?: { id: string; active?: boolean }[] };
    return (body.data ?? []).filter((m) => m.active !== false).map((m) => m.id);
  } catch {
    return [];
  }
}
