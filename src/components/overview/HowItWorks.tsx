// [FRONTEND · server component]
// What: A short "How it works" guide at the top of the Overview: the manager's 4 steps, set up ->
//       Generate -> fix errors -> Publish, and what each one changes.
// Why:  So a first-time user (or a reviewer) knows what to do and what each button does, without
//       anyone explaining it. It is plain text: no data, no clicks.

import { CalendarCog, ClipboardList, Send, Wrench, type LucideIcon } from "lucide-react";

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
      "Each red error is a day a client isn't covered. Assign one of the suggested people, or edit a cell on the Roster page.",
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
      <h2 id="how-it-works" className="text-sm font-medium">
        How it works
      </h2>
      {/* An ordered list, so screen readers announce "1 of 4"; 4 columns on wide screens, stacked
          on phones. */}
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
    </section>
  );
}
