// [FRONTEND · server component]
// What: The plain-language parts of the Guide page: the idea in one picture, how the engine decides
//       (5 steps), what is automatic and what the manager decides, and a glossary of every word and
//       symbol the app uses.
// Why:  Anyone should be able to understand, and explain, the whole system from this one page
//       (README's 8 answers, in screen-sized pieces). Text only: no data, so it shows at once.

import { ArrowRight, Building2, CalendarCog, Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CELL_CLASS, COVERAGE_STYLE } from "@/components/roster/statusStyles";
import { cn } from "@/lib/utils";

/** The key idea: two separate calendars, matched by the engine (B7). */
export function GuideIdea(): React.ReactElement {
  const box = "bg-muted/40 flex flex-1 flex-col gap-1 rounded-lg border p-3 text-sm";
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>The idea in one picture</h2>
        </CardTitle>
        <CardDescription>
          A roster is right only when two separate things line up on every day.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col items-stretch gap-3 md:flex-row md:items-center">
        <div className={box}>
          <p className="flex items-center gap-1.5 font-medium">
            <Building2 className="size-4" aria-hidden /> When each client needs people
          </p>
          <p className="text-muted-foreground">
            Each brand-process (e.g. Lumen Skincare · CS) has its own operating days, holidays and
            minimum staff. Set on <em>Coverage rules</em>.
          </p>
        </div>
        <ArrowRight
          className="text-muted-foreground mx-auto size-5 rotate-90 md:rotate-0"
          aria-hidden
        />
        <div className={cn(box, "border-primary/40 bg-primary/5")}>
          <p className="flex items-center gap-1.5 font-medium">
            <CalendarCog className="size-4" aria-hidden /> The scheduling engine
          </p>
          <p className="text-muted-foreground">
            Matches the two, day by day, and reports every place they don&apos;t fit, with a fix.
          </p>
        </div>
        <ArrowRight
          className="text-muted-foreground mx-auto size-5 -rotate-90 md:rotate-180"
          aria-hidden
        />
        <div className={box}>
          <p className="flex items-center gap-1.5 font-medium">
            <Users className="size-4" aria-hidden /> When each person can work
          </p>
          <p className="text-muted-foreground">
            Weekly offs, leave, comp-offs and unavailable days, plus how much one person can handle
            in a day. Set on <em>Employees</em> and <em>Leaves</em>.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

// The engine's steps, in the order generate.ts runs them.
const ENGINE_STEPS = [
  [
    "Which days need cover",
    "For every brand-process and day: open or closed (its calendar rule and the public holidays), and how many people (minimum staff, Saturday rules, sale days).",
  ],
  [
    "Who is away",
    "Approved leave, comp-offs and unavailable days. Pending or rejected leave is ignored.",
  ],
  [
    "Weekly offs",
    "Each person gets their weekly off on the cheapest day: leaving a client uncovered costs the most, then working too many days in a row, then missing a preferred day, then needing a backup. The hardest-to-place people go first.",
  ],
  [
    "Who works where",
    "Day by day, the hardest-to-staff work first: the main (primary) people, then the listed backups (whoever has covered least goes first), never more than a person can handle in a day.",
  ],
  [
    "Check everything",
    "The same checker runs after generating and after every edit or change, and lists each broken rule as a red error (must fix) or a grey note (a wish not met; still valid).",
  ],
] as const;

/** How the engine decides, and what stays with the manager. */
export function GuideEngine(): React.ReactElement {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>How the roster is made</h2>
        </CardTitle>
        <CardDescription>
          Plain rules in code, no AI and no randomness: the same data always gives the same roster,
          and every choice can be explained.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <ol className="flex flex-col gap-3 text-sm">
          {ENGINE_STEPS.map(([title, detail], index) => (
            <li key={title} className="flex gap-3">
              <span
                aria-hidden
                className="bg-primary/10 text-primary flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
              >
                {index + 1}
              </span>
              <p>
                <span className="font-medium">{title}. </span>
                <span className="text-muted-foreground">{detail}</span>
              </p>
            </li>
          ))}
        </ol>
        <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-1">
          <div className="rounded-lg border p-3">
            <p className="font-medium">Automatic</p>
            <p className="text-muted-foreground mt-1">
              Operating days, weekly offs, staffing with primaries and listed backups, checking
              every rule, suggesting who can cover, comp-offs for working a public holiday.
            </p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="font-medium">You decide</p>
            <p className="text-muted-foreground mt-1">
              Using someone who isn&apos;t a listed backup, giving an extra day off, approving
              leave, when to generate again, and when to publish. A change is checked and shown,
              never applied behind your back.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Every word the screens use, in plain English.
const WORDS: [string, string][] = [
  [
    "Brand-process",
    "One kind of work for one brand, e.g. Lumen Skincare · CS. It is what needs people.",
  ],
  [
    "CS · ACC · RET · NDR",
    "Customer Support · Abandoned Cart Conversions · Retention · Non-Delivery Reports (plus brand-specific ones such as COD).",
  ],
  [
    "Primary / backup",
    "A primary normally does the work. A backup is pre-approved to step in, and the engine uses them by itself.",
  ],
  [
    "Pod · pod lead · floater",
    "A pod is a team with one lead. A floater has no brand of their own and exists to cover gaps.",
  ],
  [
    "Operating calendar",
    "365 days · Daily, holidays off · Sundays and holidays off · Custom weekdays. Each brand-process has its own.",
  ],
  [
    "Minimum staff",
    "How many different people a brand-process needs that day (can differ by weekday or date).",
  ],
  [
    "Weekly off · comp-off",
    "Every person's rest day each week. Working a public holiday earns a comp-off: a day off taken later.",
  ],
  [
    "Leave · unavailable day",
    "One person's time off (only approved leave counts), or a single day they can't work (training, outage).",
  ],
  [
    "Error · note",
    "Red error: a client uncovered or a hard rule broken; fix it before publishing. Grey note: a wish not met; the roster is still valid.",
  ],
  [
    "Roster assistant",
    "The Ask button at the bottom right of every page. Ask about the month in plain words (who works on a day, why a brand has a gap, what a rule means). The server gives the AI this app's rule book and the saved roster, so it answers from them; it says so when it doesn't know, and it never changes anything.",
  ],
  [
    "AI suggestion",
    "A button in each error's How to fix box. An AI (Groq) explains the problem and recommends one of the engine's fixes. Advice only: it never changes the roster.",
  ],
  [
    "Fix all",
    "The button above the error list. It plans the engine's top fix for every red error, one at a time, re-checking the whole roster after each so no fix creates a new error, and shows you the plan first. Apply saves them as hand edits (still a draft); an error it can't fix stays red for you.",
  ],
  [
    "Searchable dropdown",
    'Any list of employees, brands, pods or processes. Click it, then type a few letters to narrow it ("pri" finds Priya) and press Enter, or scroll and click. Arrow keys move, Escape closes. Short lists (4 pods, a few roles) stay plain dropdowns.',
  ],
  [
    "Draft · published",
    "Draft: being prepared, change freely. Published: the official roster. Any later edit makes it a draft again.",
  ],
];

/** The glossary, and the key to the grid's codes and symbols. */
export function GuideGlossary(): React.ReactElement {
  const codes: [keyof typeof CELL_CLASS, string, string][] = [
    ["WORK", "CS, 2, ACC+1", "Working: the process code, or how many brand-processes"],
    ["WEEKLY_OFF", "Off", "Weekly off"],
    ["LEAVE", "L", "On leave"],
    ["COMP_OFF", "CO", "Comp-off"],
    ["HOLIDAY", "H", "Public holiday"],
    ["UNAVAILABLE", "NA", "Unavailable"],
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Words and symbols</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[11rem_1fr]">
          {WORDS.map(([word, meaning]) => (
            <div key={word} className="contents">
              <dt className="font-medium">{word}</dt>
              <dd className="text-muted-foreground mb-1 sm:mb-0">{meaning}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-col gap-4 text-sm">
          <div>
            <p className="font-medium">Roster cells</p>
            <ul className="mt-2 flex flex-col gap-1.5">
              {codes.map(([status, code, meaning]) => (
                <li key={status} className="flex items-center gap-2">
                  <span className={cn("roster-cell w-16 shrink-0 px-1", CELL_CLASS[status])}>
                    {code}
                  </span>
                  <span className="text-muted-foreground">{meaning}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-medium">Coverage rows</p>
            <ul className="mt-2 flex flex-col gap-1.5">
              {(["MET", "SHORT", "UNCOVERED", "CLOSED"] as const).map((state) => (
                <li key={state} className="flex items-center gap-2">
                  <span
                    className={cn("coverage-cell w-8 shrink-0", COVERAGE_STYLE[state].className)}
                  >
                    {COVERAGE_STYLE[state].symbol}
                  </span>
                  <span className="text-muted-foreground">{COVERAGE_MEANING[state]}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

const COVERAGE_MEANING = {
  MET: "Covered: enough people",
  SHORT: "Short: someone, but fewer than needed",
  UNCOVERED: "Uncovered: nobody",
  CLOSED: "Closed: not an operating day",
} as const;
