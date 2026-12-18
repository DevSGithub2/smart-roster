// [BACKEND · service]
// What: "AI suggestion" for one conflict on the Overview: finds the conflict in today's roster,
//       asks Groq to explain it and recommend one of the engine's fixes, and returns the answer.
// Why:  PDF §6 optional "AI-assisted explanations of scheduling conflicts". The browser sends only
//       the conflict's key; the facts come from the database here, so nothing typed by a user
//       reaches the AI. The AI only explains: the engine's fixes stay the ones that are applied.

import "server-only";
import { buildExplainPrompt, cleanAnswer, type ConflictFacts } from "@/lib/ai/explainConflict";
import type { MonthKey } from "@/lib/month";
import { createKeyedRateLimiter, createRateLimiter } from "@/lib/rateLimit";
import { AiUnavailableError, askGroq, requireGroqKey } from "@/server/ai/groq";
import { getMonthOverview, type ConflictView } from "./overviewService";
import { RosterActionError } from "./rosterService";

// Answers already given, by month and conflict (and its exact wording, so a changed conflict asks
// again). A second click, or a second visitor, costs no AI call. Capped so memory stays small.
const answers = new Map<string, string>();
const MAX_CACHED = 200;

// Rate limits (CLAUDE.md §10), all per minute and per server instance:
// - each visitor may ask 20 times (cached answers included), checked before any database work, so
//   rapid clicking can't load the database;
// - each visitor may cause 5 real AI calls, so one busy visitor can't use up everyone's share;
// - everyone together may cause 20 real AI calls, to protect the free Groq quota.
const mayAsk = createKeyedRateLimiter(20, 60_000);
const visitorMayCall = createKeyedRateLimiter(5, 60_000);
const siteMayCall = createRateLimiter(20, 60_000);

/** The facts sent to the AI: what the Overview shows for this conflict, names instead of ids. */
function factsOf(c: ConflictView): ConflictFacts {
  return {
    type: c.type,
    severity: c.severity,
    dayLabel: c.dayLabel,
    brandProcess: c.brandProcess,
    employee: c.employee,
    message: c.message,
    howToFix: c.howToFix,
    candidates: c.candidates.map((k) => ({
      name: k.name,
      reason: k.reason,
      capacityLeft: k.capacityLeft,
    })),
  };
}

/**
 * The AI's suggestion for the conflict with this key in `month`, as plain text. `visitor` tells
 * visitors apart for the per-visitor limits (their IP address, kept only in memory).
 */
export async function suggestWithAi(
  month: MonthKey,
  key: string,
  visitor: string,
): Promise<string> {
  if (!mayAsk(visitor)) {
    throw new RosterActionError("You're asking very fast. Please wait a minute and try again.");
  }
  // Today's conflicts, re-checked live; the page may be out of date.
  const overview = await getMonthOverview(month);
  const conflict = overview.conflicts.find((c) => c.key === key);
  if (!conflict)
    throw new RosterActionError("That problem has changed or is fixed. Reload the page.");

  const cacheKey = `${month}|${key}|${conflict.message}`;
  const cached = answers.get(cacheKey);
  if (cached) return cached;

  try {
    // No key: say so without counting it, since no AI call can be made (a request that never
    // reaches Groq must not use up the visitor's limit).
    requireGroqKey();
    // Only a real AI call counts toward these two limits; a cached answer above is free.
    if (!visitorMayCall(visitor)) {
      throw new RosterActionError(
        "You've asked the AI 5 times this minute. Please wait a minute and try again.",
      );
    }
    if (!siteMayCall()) {
      throw new RosterActionError(
        "Too many AI requests on the site just now. Please wait a minute and try again.",
      );
    }
    const answer = cleanAnswer(await askGroq(buildExplainPrompt(factsOf(conflict))));
    // Forget the oldest answer when full (a Map keeps insertion order).
    if (answers.size >= MAX_CACHED) answers.delete(answers.keys().next().value!);
    answers.set(cacheKey, answer);
    return answer;
  } catch (error) {
    // Groq's reasons are already friendly; show them as they are.
    if (error instanceof AiUnavailableError) throw new RosterActionError(error.message);
    throw error;
  }
}
