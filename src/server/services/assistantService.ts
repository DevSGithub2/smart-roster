// [BACKEND · service]
// What: The roster assistant: loads the month (rules, team, calendars, saved roster, live
//       conflicts), builds the fact sheet for the question, asks Groq, and returns the answer.
// Why:  PDF §6 AI-assisted explanations, as a chat. The facts are worked out here from the same
//       data and rule book the engine uses, so the AI only puts them into words. It reads; it never
//       changes the roster. Limits protect the free Groq quota and stop one visitor using it up.

import "server-only";
import { buildAssistantFacts, type AssistantSource } from "@/lib/ai/assistantFacts";
import { buildAssistantPrompt, type ChatTurn } from "@/lib/ai/assistantPrompt";
import { cleanAnswer } from "@/lib/ai/explainConflict";
import type { MonthKey } from "@/lib/month";
import { createKeyedRateLimiter, createRateLimiter } from "@/lib/rateLimit";
import { AiUnavailableError, askGroq, requireGroqKey } from "@/server/ai/groq";
import { CONFLICT_LABEL } from "@/components/roster/conflictLabels";
import { getMonthOverview } from "./overviewService";
import { RosterActionError } from "./rosterService";
import { loadRosterMonth } from "./rosterViewService";

// Per minute and per server instance (CLAUDE.md §10). Each question sends a few thousand tokens of
// facts, so these are lower than the one-conflict "AI suggestion" limits.
const visitorMayAsk = createKeyedRateLimiter(6, 60_000);
const siteMayAsk = createRateLimiter(12, 60_000);

/** Everything the fact sheet needs for `month`, loaded in two batched reads. */
async function loadSource(month: MonthKey): Promise<AssistantSource> {
  const [view, overview] = await Promise.all([loadRosterMonth(month), getMonthOverview(month)]);
  const { input, pods } = view.data;
  return {
    month,
    input,
    pods,
    roster:
      view.exists && overview.roster && overview.summary
        ? {
            status: overview.roster.status,
            entries: view.data.entries,
            coverage: view.data.coverage,
            coveragePct: overview.summary.coveragePct,
            errors: overview.summary.errors,
            notes: overview.summary.warnings,
          }
        : null,
    conflicts: overview.conflicts.map((c) => ({
      severity: c.severity,
      label: c.brandProcess ?? c.employee ?? CONFLICT_LABEL[c.type],
      dayLabel: c.dayLabel,
      message: c.message,
      howToFix: c.howToFix,
      candidates: c.candidates.map((k) => `${k.name} (${k.reason})`),
      employeeId: c.employeeId,
      brandProcessId: c.brandProcessId,
      date: c.date,
    })),
  };
}

/**
 * The assistant's answer to `question` about `month`, as plain text. `history` is the chat so far
 * (oldest first); `visitor` tells visitors apart for the limits (their IP, kept only in memory).
 */
export async function askAssistant(
  month: MonthKey,
  history: ChatTurn[],
  question: string,
  visitor: string,
): Promise<string> {
  try {
    // No key: say so before counting, since no AI call can be made.
    requireGroqKey();
    if (!visitorMayAsk(visitor)) {
      throw new RosterActionError("You've asked 6 questions this minute. Please wait a minute.");
    }
    if (!siteMayAsk()) {
      throw new RosterActionError(
        "Too many questions on the site just now. Please wait a minute and try again.",
      );
    }
    // Earlier questions help find who and what a follow-up ("and on the 21st?") is about.
    const questions = [...history.filter((t) => t.role === "user").map((t) => t.content), question];
    const facts = buildAssistantFacts(await loadSource(month), questions);
    return cleanAnswer(await askGroq(buildAssistantPrompt(facts, history, question)), 2400);
  } catch (error) {
    // Groq's reasons are already friendly; show them as they are.
    if (error instanceof AiUnavailableError) throw new RosterActionError(error.message);
    throw error;
  }
}
