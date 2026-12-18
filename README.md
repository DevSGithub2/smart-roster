# Smart Roster Management System

A web app that helps an operations manager **generate, validate and manage the monthly roster** of
a support team working across many D2C brands, processes (CS, ACC, RET, NDR + brand-specific ones)
and pods. Built for the Datastraw Tech Internship assessment.

|                   |                                                                                                    |
| ----------------- | -------------------------------------------------------------------------------------------------- |
| **Live app**      | https://smart-roster-five.vercel.app (no login needed; demo month **January 2027**)                |
| **Demo video**    | _link added on submission_                                                                         |
| **Approach note** | [`docs/APPROACH.md`](docs/APPROACH.md) · assumptions: [`docs/ASSUMPTIONS.md`](docs/ASSUMPTIONS.md) |

**At a glance:** 32 employees · 20 brands (16 single-person, 4 multi-person) · 4 pods · 4 processes ·
5 roster views · 9 conflict types · 235 unit tests · 44 browser test steps · 0 known vulnerabilities.

> The focus is the scheduling problem, not a calendar: the engine never silently produces an invalid
> roster. Every broken rule is reported, explained in plain English, and comes with who could fix it.

## Try it in 3 minutes

0. **New here?** Open **Guide** in the sidebar: the idea in one picture, a 10-stop tour of the
   demo month with a button to each place, how the engine decides, and a glossary.
1. **Overview**: January 2027 is already generated: 99.4% of required days covered, 6 errors and
   45 notes. Each error says what is wrong, **how to fix it**, and links to the exact page where
   that is done. Press **Generate** to rebuild it (about 20 ms of engine time).
2. **Roster**: switch between Company, Pod, Brand, Process and Employee views. Coverage rows show
   ✓ / ⚠ / ✕ per brand-process per day. Try _Brand → Saffron Kitchen_ (CS every day, ACC closed on
   Sundays and holidays) and _Brand → Kora Activewear_ (3 people, separate processes).
3. **Fix a gap (F1)**: on the Overview, open _Inkwell Books · CS, Wed 6 Jan_ → _Fix it_ →
   **Assign** the first suggested person. The toast reports "1 resolved, 0 new".
   **Too many days in a row**: under _Nikhil Verma_, open _Fix it: choose a day off_ →
   **Give day off**: they get a day off and someone covers that work. Fix all six errors this way and
   **Publish** goes through with no warning.
4. **Handle a change (F3)**: _Leaves & comp-offs_ → add an approved leave for Priya Sharma on
   20 Jan. Back on the Overview, Lumen Skincare's gaps appear straight away, with suggested backups.
   No regeneration is needed.
5. **Edit a cell (E7)**: click any cell in a roster grid, change it, and see what the edit fixed or broke.
6. **Publish**: with open errors you must confirm "Publish anyway"; with none it publishes at once.
7. **Change a company rule**: _Coverage rules_ → _Company working-time rule_ sets the most days in a
   row anyone may work (default 6). Lower it and the Overview shows the new errors at once.
8. **Reset demo data** (Overview) restores everything, including that limit.

## Features

| Area                     | What you get                                                                                                                                                                                                                                                                                                                                              |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Data (R1, A1–A5, S4)     | Employees, brands, processes, pods + leads, assignments (primary/backup), all editable in the UI with server-side validation; filters above every table                                                                                                                                                                                                   |
| Rules (R2, B1–B7)        | Per brand-process operating calendar (365 days / holidays off / Sundays + holidays off / custom weekdays), min staff, weekday and date overrides; a company-wide limit on days worked in a row                                                                                                                                                            |
| Availability (R3)        | Weekly-off count + preferred days per employee, leaves (only approved count), comp-offs (using one books the day off), one-off unavailable days, holidays                                                                                                                                                                                                 |
| Generation (R4, C1–C5)   | Deterministic engine: weekly offs planned around coverage, primaries then listed backups (the least-called backup first, so gaps are shared fairly), capacity and shift respected, comp-offs for holiday work; the Overview's **Fair share of work** card shows each person's days                                                                        |
| Conflicts (R6, D1–D8)    | 9 conflict types, red errors vs grey notes (soft warnings), plain-English cause, **how to fix** with one-click fixes (Assign cover; Give day off for too many days in a row), **Fix all** (every fixable error in one go, shown as a plan before anything is saved) and links to the exact page                                                           |
| Views (R5, E1–E6)        | Company, pod, brand, process, employee grids with sticky headers, conflict markers and daily coverage rows                                                                                                                                                                                                                                                |
| Changes (R7, R8, F1–F3)  | Cell edits and "Assign" suggestions are validated with an impact report; any data change is re-checked live; hand edits survive regeneration                                                                                                                                                                                                              |
| Lifecycle                | Draft → Validate → Publish (confirmation if errors remain); CSV export; reset demo data                                                                                                                                                                                                                                                                   |
| Notifications            | Bell in the header: history of every action (generated, published, edits, leaves added…) with its effect, unread count, mark read one by one or all                                                                                                                                                                                                       |
| AI suggestion (optional) | A button in every error's How to fix box: Groq (free tier) explains the problem and recommends one of the engine's fixes, labelled as AI. The server looks the conflict up itself, sends only its facts, caches answers and limits calls; the AI never changes the roster                                                                                 |
| Easy to understand       | **Guide** page (tour of the demo month, how the engine decides, **every rule exactly and which one wins a clash**, how work is shared fairly, what happens on each change, glossary); a **search box** and filters above every Manage table; **searchable dropdowns** (type to filter or scroll); fix links open the roster on the right day, highlighted |

## How it works

The app has four layers. Each layer only talks to the one below it, so the scheduling logic can be
tested on its own and the database is never reached from the browser.

```mermaid
flowchart TD
  UI["Frontend: Next.js pages<br/>Server Components + 32 small Client Components"] --> SA["Backend entry: 16 server actions + 1 route handler (CSV)<br/>every input checked with Zod"]
  SA --> SV["Services: src/server/services<br/>load the month, call the engine, save results"]
  SV --> EN["Scheduling engine: src/lib/scheduler<br/>pure TypeScript, no I/O"]
  SV --> DB["Data layer: src/server/db<br/>every Supabase query lives here"]
  SV --> AI["AI: src/server/ai/groq.ts<br/>optional, explains conflicts only"]
  DB --> PG[("Database: Supabase Postgres<br/>16 tables, RLS on, 5 SQL functions")]
```

### Frontend (what you see)

- **Next.js 16 App Router, React 19, TypeScript strict**, styled with **Tailwind CSS 4 + shadcn/ui**
  and lucide icons, with light and dark mode.
- Pages are **Server Components**: they load their data on the server and send ready HTML, so the
  data-heavy roster grids are fast and need no client-side fetching. Only the interactive parts
  (cell editor, Assign and Give day off buttons, AI suggestion, filters, month picker, notification
  bell, forms) are **Client Components** (29 of the 79 `.tsx` files).
- Pages: **Overview** (Generate · Validate · Publish, stats, conflicts with How to fix), **Roster**
  (company, pod, brand, process, employee views; coverage row per brand-process per day; click a
  cell to edit), **Guide**, and the **Manage** pages (employees, brands, processes, pods, coverage
  rules, leaves and comp-offs, holidays), each with search and filters.

### Backend (what runs on the server)

- **Server actions** (`src/features/*/actions.ts`) are the only way to change data: generate,
  validate, publish, edit a cell, assign cover, give a day off, AI suggestion, save or delete any
  Manage-page row, company settings, reset demo data, and mark notifications read. Each one checks
  its input with a **Zod** schema, then calls a service. One **route handler**
  (`/api/roster-csv`) exports the roster to CSV.
- **Services** (`src/server/services`) do the work. For example, Generate (`generateMonth`):
  1. Load the month's data in a few batched reads (`loadSchedulerInput`).
  2. Run the engine (`generateRoster`), keeping cells the manager edited by hand.
  3. Save the draft roster and its conflicts in one SQL transaction (`save_roster_draft`).
- Every time a roster page opens, `getMonthOverview` applies any later data change to the saved
  roster (a new or cancelled leave, a changed rule) and re-checks it with the same `validateRoster`.
  That is how changes are handled without rebuilding by hand.

### Scheduling engine (the core)

- Plain TypeScript functions in `src/lib/scheduler`, with no database, network or UI code:
  `calendar` (which days each brand-process needs cover), `availability` (leave, comp-offs,
  unavailable days), `weeklyOffs` (who is off when), `assignWork` (who works where),
  `validate` (all 9 conflict types), `suggestBackup` and `suggestDayOff` (ranked fixes).
- **Deterministic:** the same data always gives the same roster. No AI makes scheduling decisions.
- **One validator for everything:** generation, hand edits, Assign, Give day off, Fix all, and the re-check
  on every page all call `validateRoster`.

### Database

- **Supabase Postgres**, schema in `supabase/migrations`. **16 tables:** `pods`, `employees`,
  `brands`, `processes`, `brand_processes` (each brand's process with its own calendar, minimum
  staff and day rules), `assignments` (who covers which brand-process, primary or backup),
  `holidays`, `coverage_overrides`, `leaves`, `comp_offs`, `availability`, `rosters`,
  `roster_entries` (one row per person per day), `conflicts`, `activity_log`, `company_settings`.
- **5 SQL functions** do multi-row writes as single transactions: `save_roster_draft`,
  `publish_roster`, `save_manual_edit`, `replace_roster_conflicts`, `reset_demo_data`.
- Foreign keys, unique constraints (one entry per person per day per roster) and indexes on the
  roster's hot paths. **Row Level Security is on for every table**; only the server's secret key
  can read or write.
- Each roster has a **version** that goes up on every change, so an edit sent from an out-of-date
  page is refused instead of overwriting someone else's work.

### AI (optional) and hosting

- **AI suggestion** (`src/server/ai/groq.ts`, Groq free tier): explains one conflict and recommends
  one of the engine's own fixes. It never changes the roster. Details are in the security table below.
- **Roster assistant** (the **Ask** button on every page): a chat about the month ("Who works on
  20 Jan?", "Why is Inkwell Books uncovered?"). The server builds a fact sheet for each question
  from the same rule book the Guide shows (`src/lib/rules/ruleBook.ts`) and the saved roster
  (`src/lib/ai/assistantFacts.ts`): the rules, calendars, staff, leave, open errors and the
  day-by-day roster of whoever the question names. Groq only puts those facts into words; it is told
  to say when the facts don't hold the answer, and it can't change anything.
- **Hosting:** the app runs on **Vercel**, with server functions in Mumbai (`bom1`) next to the
  **Supabase** database. No login is needed for the demo.

## Security and code quality

| Area         | What is in place                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Secrets      | Keys live only in environment variables on the server (`src/server/env.ts`, checked with Zod at startup). Nothing is prefixed `NEXT_PUBLIC_`; `.env.local` is git-ignored and only `.env.example` is committed.                                                                                                                                                                                                                                                                                                                                                                                                 |
| Database     | The browser never talks to Supabase. Row Level Security is on for every table; all queries use supabase-js parameters (no SQL built from strings); multi-row writes are single SQL transactions.                                                                                                                                                                                                                                                                                                                                                                                                                |
| Input        | Every server action and form validates its input with **Zod** on the server, even when the form already checked it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Safe edits   | Each roster page carries the roster's version; an edit from an out-of-date page is refused, not silently applied.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| AI           | The browser sends only an error's key; the server looks the conflict up and sends Groq only its facts (no user text, no secrets). Answers are cached; per-visitor and site-wide rate limits, a 12 s timeout and one retry. The **assistant** does send the visitor's question: it is checked with Zod and capped at 500 characters (6 earlier turns at most), sent only as a user message after the instructions and facts, which tell the AI to answer only from the facts and to refuse anything else; 6 questions a visitor and 12 for the site a minute. Neither can change the roster: both are read only. |
| Output       | No `dangerouslySetInnerHTML`; React escapes all text.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Dependencies | `npm audit --omit=dev`: 0 known vulnerabilities.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Code quality | TypeScript `strict`, no `any`; ESLint and Prettier clean; the engine is pure functions with no I/O; every file starts with a short "what / why" header.                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Tests        | 235 Vitest unit tests (engine, validator, views, forms, AI service, assistant, Fix all) and 42 Playwright browser tests run against a real database.                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

**Known limit (by design for the public demo):** there is no login, so anyone with the link can
change the demo data; **Reset demo data** restores it. Adding roles is the first item in answer 8.

## Project structure

```
src/
  app/            pages: Overview, Roster views, Guide, Manage pages; api/roster-csv
  components/     UI: roster grid, conflict panel, forms, layout
  features/       per-domain Zod schemas, server actions and queries
  lib/scheduler/  the engine: calendar, generate, validate, suggestBackup (pure, tested)
  lib/ai/         builds the AI prompt (pure)
  server/         env, Supabase client and queries, services, Groq call, seed data
supabase/         SQL migrations (tables, RLS, transactions) and seed
e2e/              Playwright browser tests
docs/             approach, assumptions, demo script, code walkthrough, progress log
```

More detail: [`docs/APPROACH.md`](docs/APPROACH.md) · every assumption: [`docs/ASSUMPTIONS.md`](docs/ASSUMPTIONS.md)
· build log: [`docs/PROGRESS.md`](docs/PROGRESS.md).

## Tell us how you think

**1. How are employees, brands, processes, pods and their relationships modelled?**
Pods have one lead, who is also an employee. Employees and brands each belong to one pod. Processes
are a global catalogue. The key table is **`brand_processes`**: one row per process a brand runs,
holding _its own_ operating calendar, minimum staff, weekday rules and shift. **`assignments`** link
an employee to a brand-process as `primary` or `backup`, and one person can have many. Employee
availability (weekly-off count, preferred days, daily capacity, leaves, comp-offs, unavailable days)
is stored separately. So the **brand's operating calendar and the employee's schedule are two
independent models** (B7), and the engine matches them.

**2. How is the roster generated and checked against constraints?**
For each day the engine works out which brand-processes need people and how many: calendar rule +
holidays + weekday rule + date override. It marks absences (approved leave, comp-off, unavailable).
It plans weekly offs week by week, the **most constrained people first**, by choosing the day with
the lowest cost: leaving a client uncovered ≫ a stretch longer than the company limit of days in a
row ≫ ignoring a preference ≫ needing a backup ≫ two co-workers off together. It then assigns work
day by day, **scarcest brand-process first**: the people a brand needs, then listed backups, then
extra primaries, within each person's daily capacity and shift. This is a greedy heuristic with
those orderings, not an exact solver: on 4,000 random small teams it left 12% fewer person-days
uncovered than filling in id order, and was slightly worse in 14 of them. Because generation and
validation are separate, an exact solver (CP-SAT) could replace the greedy step and the same
`validateRoster` would still check its result. Finally
`validateRoster` checks the result for every hard rule and preference. Hard rules
(coverage, leave, weekly-off entitlement, days in a row, capacity, shift) are **errors**. Preferences are
**warnings**, shown on screen as grey **Notes** (only red is an alarm), and each says why the
preference lost (e.g. "client coverage takes priority").
Changes after generation (a new leave, a cancelled leave, a brand needing more people, a paused
brand) are applied to the **saved** roster every time it is shown and re-checked with the same
function: a new leave turns the person's day into a gap with cover suggestions, a cancelled one
frees them again, and a raised requirement flags each day that is now short. Nothing is rebuilt by
hand, and nothing is rewritten without the manager.

**3. How are single-resource and multi-employee brands handled?**
The same way. A "single-resource brand" is not a special type, just a brand where one person is
the primary on every process. The difference shows in the data: a single resource covers all the
brand's processes that day (each counts toward their capacity), so their weekly off needs a backup.
Multi-employee brands can share a process (Orbit: two people on CS, both needed on Saturdays) or
split processes (Kora: CS / ACC / NDR, with ACC backing up CS). The brand view labels each brand
"Single-resource" or "Multi-employee (n)".

**4. What happens when the only employee of a brand is unavailable on a required day?**
The engine fills the day with the brand-process's **listed backup** if that person is free and
has capacity (Priya's leave on Lumen → Arjun). If nobody listed is free, it reports an error
naming the cause ("Tanvi Kulkarni is on weekly off") and a **ranked list of people who could
cover**: listed backup → same-pod floater → pod lead → same-process agents → other floaters, each
with remaining capacity. The manager clicks **Assign**. If the list is empty, the conflict is
flagged **"Needs decision"**.

**5. How are conflicting requirements or insufficient staffing handled?**
Hard always beats soft: a preferred off day gives way to required coverage, and a warning records
it. When even the hard rules can't all be met (more coverage needed than people available), the
engine does not hide it. It keeps every hard employee rule (no one is put to work on leave or
beyond capacity) and reports the unmet coverage as a typed error: no coverage, understaffed, or
an absence leaving a gap. Multi-brand impact gets its own conflict (D5). The limit on days in a row is handled the same way: coverage wins, and the stretch is reported as an error (in the demo, Nikhil Verma works 8 days in a row: Nikhil is the only person on Hearth Candles, which runs Mon–Sat, so the only gap-free day off that week was Sun 10 Jan). The Overview then offers days off that fix it, each with someone covering Nikhil's work that day and each checked by the same validator to clear the error without adding a new one; the manager picks one. Publishing with open errors
needs explicit confirmation and is marked "published with errors".

**6. What is automated and what is left to humans?**
_Automated:_ operating days, weekly-off planning, assignment of primaries and **pre-approved**
backups, validation, suggestions, comp-off credit for holiday work, and re-checking after every
change. _Human:_ pulling in people who aren't listed backups (cross-pod moves change someone's
workload, so it's a manager call), approving leave, accepting or fixing a gap, choosing when to
regenerate, and publishing. A data change is re-checked and shown, but it never silently rewrites
a roster the team may already be following. The optional **AI suggestion** (Groq) only explains a
conflict and recommends one of the engine's fixes; the engine stays deterministic, and the manager
still presses the button that applies a fix.

**7. What would change if the number of teams and brands doubled?**
Little in the design. The engine is O(days × brand-processes × assignees) and runs in about 20 ms
for 32 people, so 2× is still well under a second. Reads are batched per month (about 11 reads,
never one per day or cell) and paged past Supabase's 1000-row limit (tested with 2,345 rows). New
brands, processes, rules and people are data, not code. What I would add: grid virtualisation or
per-pod paging (the company grid has about 2,000 cells today), pod-lead logins that only see
their pod, and storing conflicts per change instead of recomputing on every view.

**8. What would you improve first with one more week?**
(1) Roles and login: today the public demo has none (anyone can change data), by design (P1). The
plan: Supabase Auth, a `manager` role that can do everything and a `pod_lead` role limited to their
own pod, and a role check at the top of every server action (the actions are already the single
door to the database, so this is one function, not a rewrite). (2) A leave approval
workflow with notifications. (3) Multiple shifts and half-day leave (today: one day shift,
full-day leave). (4) "What-if" comparison of two plans before publishing. (5) Keep the AI rate limits and answer
cache in the database instead of server memory, so they hold across server copies. (6) Run the browser tests on every push,
against a separate test database instead of the shared demo.

## Run locally

Requires Node.js 20+ and a Supabase project.

```bash
npm install
cp .env.example .env.local   # SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (sb_secret_…)
npx supabase login           # once, opens the browser
npx supabase link --project-ref <your-project-ref>
npm run db:push              # create tables + SQL functions (supabase/migrations)
npm run db:seed              # load the demo dataset (replaces all data)
npm run dev                  # http://localhost:3000, then press Generate
```

| Variable                    | Where           | Purpose                                                                                                  |
| --------------------------- | --------------- | -------------------------------------------------------------------------------------------------------- |
| `SUPABASE_URL`              | server          | Project URL                                                                                              |
| `SUPABASE_SERVICE_ROLE_KEY` | server (secret) | Secret key; never sent to the browser                                                                    |
| `SUPABASE_DB_PASSWORD`      | local CLI only  | Lets `supabase db push` apply migrations                                                                 |
| `GROQ_API_KEY`              | optional        | "AI suggestion" button (free Groq key from console.groq.com); without it the button says it isn't set up |
| `GROQ_MODEL`                | optional        | Groq chat model to try first; if the key can't use it, the app picks one it can                          |

| Script              | What it does                                                      |
| ------------------- | ----------------------------------------------------------------- |
| `npm run dev`       | Start the dev server                                              |
| `npm run build`     | Production build                                                  |
| `npm run typecheck` | Generate route types and run `tsc`                                |
| `npm run lint`      | ESLint                                                            |
| `npm test`          | Vitest (engine, views, forms, data mapping)                       |
| `npm run test:e2e`  | Playwright browser tests (see below)                              |
| `npm run format`    | Prettier                                                          |
| `npm run db:push`   | Apply new migrations to the linked Supabase project               |
| `npm run db:seed`   | Reset the database to the demo dataset                            |
| `npm run db:types`  | Regenerate `src/server/db/database.types.ts` from the live schema |

### Browser tests

`npm run test:e2e` builds the app, starts it on port 3100 and clicks through it in Chromium
(`e2e/`, 42 tests, plus a demo-data reset before and after: 44 steps). It covers:

- **The manager's month:** generate, validate, fix a gap with a suggested backup, edit a cell,
  add and remove a late leave, edit a table row, publish with open errors.
- **Fixing everything:** follow each error's links to the right page, fix all six demo errors from
  the Overview (Assign, Give day off), then all six at once with Fix all, publish a clean roster, fix a late leave, cancel a leave (the person is freed again); the AI suggestion button; search; the Guide.
- **Every roster view** (company, pod, brand, process, employee) and the CSV export.
- **Every page at 360–1440 px**, failing if a page scrolls sideways.

Any error in the browser console fails the test that caused it.

```bash
npx playwright install chromium                                     # once
npm run test:e2e                                                    # local build, uses .env.local
E2E_BASE_URL=https://smart-roster-five.vercel.app npm run test:e2e  # or test the live demo
```

The tests use a real database: the one in `.env.local`, or the live demo's. They change its data
while they run, and press **Reset demo data** before the first test and after the last, so the
demo ends as seeded even when a test fails. `npx playwright show-report` opens the last run's report.

## Tech stack

Next.js 16 (App Router) + TypeScript (strict) · Tailwind CSS + shadcn/ui · Supabase (Postgres, RLS)
· Zod · Vitest · Playwright · Vercel (functions in Mumbai, next to the database). The scheduling
engine is plain, deterministic TypeScript, with no solver library and no AI making decisions.
