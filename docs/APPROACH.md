# Approach note

A picture version of this note, with diagrams: [APPROACH_VISUAL.html](APPROACH_VISUAL.html) (open it in a
browser).

## The problem as I framed it

A roster is valid only if two independent things line up every day: **when each client needs
people** (a brand-process's operating calendar and minimum staff) and **when each person can work**
(weekly offs, leave, comp-offs, capacity). Most of the difficulty is in the cases where they
_don't_ line up: a one-person brand open on Sunday, a leave approved after the roster was made, two
people who both want Sunday off. So I built a scheduler that **always says what it could not do and
why**, instead of a calendar that hides gaps.

## Solution

1. **Model the two calendars separately (B7).** `brand_processes` holds operating rules (calendar
   rule, min staff, weekday and date overrides, shift). Employees hold their weekly-off count,
   preferred days and daily capacity; leaves, comp-offs and unavailable days are separate tables.
   `assignments` (primary / backup) connect the two.
2. **A pure, deterministic engine** (`src/lib/scheduler`):
   required staff per day → absences → weekly offs chosen by cost (gap ≫ preference ≫ backup
   needed ≫ crowding) → assign primaries, then listed backups, within capacity and shift →
   comp-offs earned for holiday work. Same input, same roster: everything is sorted by id and ties
   are broken by fixed rules (the person called on to cover least so far goes first), so there is
   no randomness. A unit test generates a month twice and compares.
   **Hard rules** (a break is a red error, and they always win): required coverage and minimum
   staff, approved leave and comp-offs, holidays per calendar rule, weekly-off entitlement, the
   limit on days worked in a row (6 by default, editable), and daily capacity. **Soft rules** (a
   break is a grey note, the roster stays valid): preferred weekly-off day, fair spread of offs,
   preferred backup. The work is also spread evenly: weekly offs go where they cost coverage
   least, co-workers on one brand get different off days, and backup call-ins go to whoever has
   been called least ("Fair share of work" on the Overview).
3. **One validator** (`validateRoster`) used for generation, manual edits, "Apply suggestion" and the
   live re-check on every page. It emits typed conflicts (no coverage, understaffed, absence gap,
   over capacity, shift clash, multi-brand gap, weekly off missing, too many days in a row,
   preference not met) with
   severity, a plain-English message and ranked cover candidates. On the Overview every conflict
   also says **how to fix it**, with one-click fixes (assign cover; for too many days in a row, a
   day off with cover, proven by the validator to add no new error) and links to the exact page.
   **Fix all** does that for every error in one go: for each error, in date order, it tries the
   engine's ranked fixes on a copy, keeps the first that clears the error and creates no new one,
   and shows the plan before anything is saved. An error with no safe fix stays red for the
   manager.
4. **Human in control.** The engine generates, validates and suggests. The manager edits, assigns
   suggested cover, regenerates (hand edits are kept) and publishes, with confirmation if errors
   remain.
5. **AI only explains.** Groq (free tier) words an "AI suggestion" for a conflict and answers
   questions in the **Ask** chat from the rule book and the saved roster. It cannot change
   anything, visitor text is capped and rate limited, and the server builds every prompt from the
   database.

## Architecture

Next.js App Router (Server Components for data-heavy views, small client components for
interaction) → Zod-validated server actions → services → pure engine + data layer → Supabase
Postgres. RLS is enabled with no public policies, so only the server (secret key) can read or
write. Multi-row writes are SQL functions, so a roster is saved or published in one transaction.
Vercel functions run in Mumbai next to the database.

## Key decisions and trade-offs

| Decision                                      | Why                                                                                     | Trade-off                                                       |
| --------------------------------------------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Greedy, cost-based engine instead of a solver | Explainable, deterministic, ~20 ms; each choice can be traced to a rule                 | Not a proven global optimum; conflicts are reported, not hidden |
| Only listed backups are auto-assigned         | Pulling someone off another pod changes their workload: a manager's call                | More "suggestion" conflicts the manager must click through      |
| Re-validate live, don't auto-regenerate       | A change shows its impact at once without silently rewriting a roster people may follow | The manager presses Generate to re-plan                         |
| Comp-offs credited at publish                 | Experimenting with drafts must not create comp-offs                                     | Draft views show holiday work before it is credited             |
| No login on the demo                          | Testable without setup (brief §7); "Reset demo data" undoes testers' changes            | Not production auth: roles are the first thing I'd add          |
| No AI in decisions                            | Scheduling must be reproducible and testable; AI is used only to explain and answer     | AI wording can be wrong, so it is labelled and never applied    |
| Fix all shows a plan, then saves              | One click for the whole list, but the manager sees every change before it is saved      | Saves only fixes the engine can prove safe; the rest stay red   |

## Quality

235 unit tests (engine scenarios F1, F2, B1–B5, D1–D8, determinism, the real demo month, views,
forms, data mapping, fixes, Fix all, the AI prompts). 42 browser tests (Playwright) click through
the real app, on a local build or the live deployment: the manager's month, fixing every demo
error one by one and with Fix all, publishing clean, every view, every page at phone widths. Mutation checks
prove both suites catch real bugs. Strict TypeScript with no `any`.
