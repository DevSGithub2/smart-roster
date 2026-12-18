// [FRONTEND · client component (runs in the browser)]
// What: The roster assistant: a round "Ask" button at the bottom right of every page that opens a
//       chat panel. The manager asks about the month in plain words ("Who works on 20 Jan?",
//       "Why is Inkwell Books uncovered on 6 Jan?") and gets a short answer.
// Why:  PDF §6 AI-assisted explanations, for any question, not just one conflict. The answer is
//       built on the server from this app's rules and saved roster (assistantService.ts); the
//       browser only keeps the chat. Labelled as AI, and it never changes anything.

"use client";

import { MessageCircleQuestion, Send, Sparkles, Trash2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { askAssistantAction } from "@/features/assistant/actions";
import { MAX_HISTORY_TURNS, MAX_QUESTION_CHARS, type ChatTurn } from "@/lib/ai/assistantPrompt";
import { formatMonth, parseMonth } from "@/lib/month";

// Starting points for someone who doesn't know what to ask; each one exercises a different part of
// the rules (a day, a gap, a calendar rule, a sole-resource brand).
const SUGGESTIONS = [
  "What are the red errors this month, and how do I fix them?",
  "Who is off on 20 Jan, and is every brand covered?",
  "Why does Saffron Kitchen ACC have no one on Sundays?",
  "Who could cover Lumen Skincare if Priya Sharma is away?",
];

export function AssistantChat(): React.ReactElement {
  const month = parseMonth(useSearchParams().get("month"));
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [question, setQuestion] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const bottom = useRef<HTMLDivElement>(null);

  // A new month starts a new chat: the old answers were about another roster.
  const [chatMonth, setChatMonth] = useState(month);
  if (chatMonth !== month) {
    setChatMonth(month);
    setTurns([]);
    setError(null);
  }

  // Keep the newest message in view.
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [turns, pending]);

  const ask = (text: string): void => {
    const q = text.trim();
    if (!q || pending) return;
    setError(null);
    setQuestion("");
    const history = turns.slice(-MAX_HISTORY_TURNS);
    setTurns((prev) => [...prev, { role: "user", content: q }]);
    startTransition(async () => {
      const result = await askAssistantAction({ month, question: q, history });
      if (result.ok) setTurns((prev) => [...prev, { role: "assistant", content: result.data }]);
      else setError(result.error);
    });
  };

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          className="fixed right-5 bottom-5 z-40 h-11 rounded-full px-4 shadow-lg"
          aria-label="Ask the roster assistant"
        >
          <MessageCircleQuestion className="size-5" aria-hidden />
          Ask
        </Button>
      </SheetTrigger>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b">
          <SheetTitle className="flex items-center gap-2">
            <Sparkles className="size-4 text-violet-600 dark:text-violet-400" aria-hidden />
            Roster assistant
          </SheetTitle>
          <SheetDescription>
            Ask about {formatMonth(month)}: who works when, why a gap exists, what a rule means. It
            answers from this app&apos;s rules and saved roster. Written by AI (Groq), so check
            important answers; it never changes the roster.
          </SheetDescription>
        </SheetHeader>

        {/* The chat. aria-live: a screen reader reads each new answer. */}
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-3" aria-live="polite">
          {turns.length === 0 && (
            <div className="flex flex-col gap-2">
              <p className="text-muted-foreground text-xs">Try one of these:</p>
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => ask(s)}
                  className="hover:bg-muted rounded-lg border px-3 py-2 text-left text-sm"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          {turns.map((t, i) =>
            t.role === "user" ? (
              <p
                key={i}
                className="bg-primary text-primary-foreground ml-8 self-end rounded-2xl rounded-br-sm px-3 py-2 text-sm"
              >
                {t.content}
              </p>
            ) : (
              <section
                key={i}
                aria-label="Assistant answer"
                className="bg-muted mr-8 rounded-2xl rounded-bl-sm px-3 py-2 text-sm whitespace-pre-line"
              >
                {t.content}
              </section>
            ),
          )}
          {pending && <p className="text-muted-foreground text-sm">Checking the roster…</p>}
          {error && <p className="text-sm text-red-700 dark:text-red-400">{error}</p>}
          <div ref={bottom} />
        </div>

        {/* The question box; Enter sends. */}
        <form
          className="flex items-center gap-2 border-t p-3"
          onSubmit={(event) => {
            event.preventDefault();
            ask(question);
          }}
        >
          <Input
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            maxLength={MAX_QUESTION_CHARS}
            placeholder="Ask about this month's roster…"
            aria-label="Your question"
            disabled={pending}
          />
          <Button
            type="submit"
            size="icon"
            disabled={pending || !question.trim()}
            aria-label="Send"
          >
            <Send aria-hidden />
          </Button>
          {turns.length > 0 && (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={() => {
                setTurns([]);
                setError(null);
              }}
              aria-label="Clear the chat"
            >
              <Trash2 aria-hidden />
            </Button>
          )}
        </form>
      </SheetContent>
    </Sheet>
  );
}
