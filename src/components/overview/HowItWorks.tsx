// [FRONTEND · server component]
// What: A short "How it works" guide at the top of the Overview: the manager's 4 steps, set up ->
//       Generate -> fix errors -> Publish, on one line; "What each step does" opens the details.
// Why:  So a first-time user (or a reviewer) knows what to do and what each button does, without
//       anyone explaining it. Plain text, plus a link to the Guide page's 5-minute tour.

import {
  ArrowRight,
  BookOpen,
  CalendarCog,
  ClipboardList,
  Send,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

// The four steps, in order. `title` is the action, `detail` says what it does and changes.
const STEPS: { icon: LucideIcon; title: string; detail: string }[] = [
  {
    icon: ClipboardList,
    title: "Set up",
    detail:
      "Add employees, brands and leaves under Manage. Coverage rules say when each brand needs people and who covers it.",
  },
  {
    icon: CalendarCog,
    title: "Generate",
    detail: "Builds the whole month automatically and saves it as a draft. Nothing is final yet.",
  },
  {
    icon: Wrench,
    title: "Fix red errors",
    detail:
      "Each red error says what is wrong and how to fix it: one click assigns a suggested person or gives a day off, or a link opens the right page.",
  },
  {
    icon: Send,
    title: "Publish",
    detail:
      "Marks the roster as the official version. Nothing is emailed: share it with Export CSV on the Roster page.",
  },
];

/** The manager's month in 4 numbered steps. */
export function HowItWorks(): React.ReactElement {
  return (
    <section aria-labelledby="how-it-works" className="bg-card rounded-xl border px-4 py-3">
      {/* Title on the left; on the right, the way into the Guide for anyone seeing the app for the
          first time. */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="how-it-works" className="text-sm font-medium">
          How it works
        </h2>
        <Link
          href="/guide"
          className="text-primary inline-flex items-center gap-1.5 text-sm font-medium hover:underline"
        >
          <BookOpen className="size-4" aria-hidden />
          New here? Take the 5-minute tour
          <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>
      {/* The steps on one line, so the Overview starts with the numbers, not a wall of text. */}
      <ol className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        {STEPS.map(({ icon: Icon, title }, index) => (
          <li key={title} className="flex items-center gap-2">
            {index > 0 && <ArrowRight className="text-muted-foreground size-3.5" aria-hidden />}
            <span className="bg-primary/10 text-primary flex size-5 items-center justify-center rounded-full text-xs font-semibold">
              {index + 1}
            </span>
            <Icon className="size-3.5" aria-hidden />
            <span className="font-medium">{title}</span>
          </li>
        ))}
      </ol>
      {/* What each step does and changes, folded away until asked for. */}
      <details className="group/how mt-2">
        <summary className="text-muted-foreground hover:text-foreground w-fit cursor-pointer text-xs">
          What each step does
        </summary>
        <ol className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {STEPS.map(({ icon: Icon, title, detail }, index) => (
            <li key={title} className="flex gap-3">
              <span
                className="bg-primary/10 text-primary flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
                aria-hidden
              >
                {index + 1}
              </span>
              <div className="text-sm">
                <p className="flex items-center gap-1.5 font-medium">
                  <Icon className="size-3.5" aria-hidden />
                  {title}
                </p>
                <p className="text-muted-foreground mt-0.5">{detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}
