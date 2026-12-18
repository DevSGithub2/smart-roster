// [LIB · pure helper (no database, no network)]
// What: Builds the two messages sent to the AI for "AI suggestion": the instructions (system) and
//       the facts of one conflict (user), with every field capped in size.
// Why:  PDF §6 optional "AI-assisted explanations of scheduling conflicts". The AI only explains and
//       recommends among the fixes the engine already found; it never decides the roster
//       (CLAUDE.md §4). Kept pure so it can be unit-tested, and so it is easy to see exactly what
//       leaves the server: only this conflict's facts, never secrets or other data (CLAUDE.md §10).

/** The facts of one conflict, as the Overview shows them. */
export type ConflictFacts = {
  type: string;
  severity: "error" | "warning";
  dayLabel: string;
  brandProcess: string | null;
  employee: string | null;
  message: string;
  howToFix: string;
  candidates: { name: string; reason: string; capacityLeft: number }[];
};

/** One message to the AI. "assistant" is an earlier answer, sent back for a follow-up question. */
export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

// Size caps: a conflict's text is short, but the caps guarantee a small, predictable prompt.
const MAX_FIELD = 400;
const MAX_CANDIDATES = 5;

/** Shortens a text to `max` characters, marking the cut. */
const cap = (text: string, max = MAX_FIELD): string =>
  text.length <= max ? text : `${text.slice(0, max - 1)}…`;

// The instructions. Plain text only (the page shows it as text), short, grounded in the facts given,
// and clear that the engine's fixes are the safe ones.
const SYSTEM = [
  "You help an operations manager fix one problem in a monthly staff roster for customer-support teams.",
  "Use only the facts given. Never invent people, dates, brands or rules.",
  "Write plain text, no markdown, at most 5 short lines:",
  "1) what the problem means for the client or the employee, in one sentence;",
  "2) the fix you recommend, choosing among the options given (name the person or the day), and why;",
  "3) one thing to check before applying it.",
  "The roster engine has already checked the options it lists, so prefer them over any other idea.",
].join("\n");

/** The messages for one conflict: instructions plus its facts, each field capped. */
export function buildExplainPrompt(facts: ConflictFacts): ChatMessage[] {
  const lines = [
    `Problem type: ${facts.type} (${facts.severity === "error" ? "must be fixed" : "information only"})`,
    `Day: ${facts.dayLabel}`,
    facts.brandProcess && `Brand and process: ${cap(facts.brandProcess, 120)}`,
    facts.employee && `Employee: ${cap(facts.employee, 120)}`,
    `What the engine found: ${cap(facts.message)}`,
    `How to fix (from the engine): ${cap(facts.howToFix)}`,
  ];
  const options = facts.candidates.slice(0, MAX_CANDIDATES);
  if (options.length > 0) {
    lines.push("People the engine says could cover it (best first):");
    for (const c of options) {
      lines.push(`- ${cap(c.name, 80)}: ${cap(c.reason, 120)}; can take ${c.capacityLeft} more`);
    }
  }
  return [
    { role: "system", content: SYSTEM },
    { role: "user", content: lines.filter(Boolean).join("\n") },
  ];
}

/** Cleans the AI's answer for display as plain text: no markdown marks, no empty lines, capped
 *  at `max` characters (the assistant allows longer answers, such as a day's list of people). */
export function cleanAnswer(text: string, max = 1200): string {
  return cap(
    text
      .replace(/\*\*|__|`|^#+\s*/gm, "")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .join("\n"),
    max,
  );
}
