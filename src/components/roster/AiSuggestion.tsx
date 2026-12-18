// [FRONTEND · client component (runs in the browser)]
// What: The "AI suggestion" button in an error's How to fix box. Pressing it asks the server, which
//       asks Groq to explain the problem and recommend one of the engine's fixes, and shows the
//       answer below, clearly labelled as written by AI.
// Why:  PDF §6 optional "AI-assisted explanations of scheduling conflicts". The answer is advice
//       only: the buttons above it (Assign, Give day off) are the engine's checked fixes, and the
//       AI never changes the roster (CLAUDE.md §4).

"use client";

import { Sparkles } from "lucide-react";
import { useState, useTransition } from "react";
import { aiSuggestionAction } from "@/features/roster/actions";
import type { MonthKey } from "@/lib/month";

type Props = { month: MonthKey; conflictKey: string };

// What the box shows: nothing asked yet, the AI's answer, or why there is none.
type Answer = { text: string } | { error: string } | null;

/** Asks the AI about one conflict on demand (one call per click; answers are cached on the server). */
export function AiSuggestion({ month, conflictKey }: Props): React.ReactElement {
  const [answer, setAnswer] = useState<Answer>(null);
  const [pending, start] = useTransition();

  const ask = (): void =>
    start(async () => {
      const result = await aiSuggestionAction({ month, key: conflictKey });
      setAnswer(result.ok ? { text: result.data } : { error: result.error });
    });

  return (
    // Once there is an answer (or an error) it takes the full row width, below the fix buttons.
    <div className={`flex flex-col gap-1.5 text-xs ${answer ? "basis-full" : ""}`}>
      {/* Shown until there is an answer; after an error it becomes "Try again". */}
      {!(answer && "text" in answer) && (
        <button
          type="button"
          onClick={ask}
          disabled={pending}
          className="bg-background hover:bg-muted flex w-fit items-center gap-1.5 rounded-md border px-2.5 py-1 font-medium disabled:opacity-60"
        >
          <Sparkles className="size-3.5 text-violet-600 dark:text-violet-400" aria-hidden />
          {pending ? "Asking AI…" : answer ? "Try again" : "AI suggestion"}
        </button>
      )}
      <div aria-live="polite">
        {answer && "error" in answer && <p className="text-muted-foreground">{answer.error}</p>}
        {answer && "text" in answer && (
          <section
            aria-label="AI suggestion"
            className="rounded-md border border-violet-200 bg-violet-50/60 px-3 py-2 dark:border-violet-900 dark:bg-violet-950/30"
          >
            <p className="mb-1 flex items-center gap-1.5 font-medium text-violet-800 dark:text-violet-300">
              <Sparkles className="size-3.5" aria-hidden />
              AI suggestion
            </p>
            {/* Plain text (React escapes it); line breaks kept. */}
            <p className="text-foreground whitespace-pre-line">{answer.text}</p>
            <p className="text-muted-foreground mt-1.5">
              Written by AI (Groq) from this problem&apos;s details. It can be wrong: check it
              before acting. The fixes above come from the roster engine and are checked.
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
