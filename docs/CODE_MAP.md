# Code map: which file does what

Every source file starts with a header comment:

```
// [LAYER]
// What: what this file does
// Why:  why it exists (and which requirement it serves, e.g. F1, E7)
```

Files that already had a detailed explanation (the scheduling engine, the SQL migrations) only got
the `[LAYER]` tag on top of it. Below the header, every block of code has a comment saying what it
does and why. For a beginner-friendly tour with links to the exact lines, read
[CODE_WALKTHROUGH.md](CODE_WALKTHROUGH.md). This page is the map that ties the layers together, and covers the
files that cannot hold comments (JSON).

## The layers

| Tag                                   | Runs where                      | Folder                         |
| ------------------------------------- | ------------------------------- | ------------------------------ |
| `FRONTEND · page`                     | Server, sent to browser as HTML | `src/app/(dashboard)/`         |
| `FRONTEND · server component`         | Server, sent to browser as HTML | `src/components/`              |
| `FRONTEND · client component`         | **Browser** (`"use client"`)    | `src/components/`              |
| `FRONTEND · shadcn/ui building block` | Browser (generated, not edited) | `src/components/ui/`           |
| `BRIDGE · server actions`             | Server (`"use server"`)         | `src/features/*/actions.ts`    |
| `BRIDGE · input validation (Zod)`     | Server                          | `src/features/*/schema(s).ts`  |
| `BACKEND · API route`                 | Server                          | `src/app/api/`                 |
| `BACKEND · service`                   | Server                          | `src/server/services/`         |
| `BACKEND · Supabase database access`  | Server (`import "server-only"`) | `src/server/db/`               |
| `BACKEND · secrets`                   | Server only                     | `src/server/env.ts`            |
| `ENGINE`                              | Anywhere: pure functions        | `src/lib/scheduler/`           |
| `SHARED HELPER`                       | Anywhere: pure functions        | `src/lib/`                     |
| `SUPABASE · migration`                | Inside Postgres                 | `supabase/migrations/`         |
| `DEMO DATA`                           | Server / your machine           | `src/server/seed/`, `scripts/` |
| `TEST · unit` / `TEST · browser`      | Your machine / CI               | `*.test.ts`, `e2e/`            |
| `CONFIG`                              | Build time                      | project root                   |

```
 BROWSER                      VERCEL SERVER                                       SUPABASE
 client components ──click──► server actions (Zod) ──► services ──► db/* ──────►  Postgres
                                                          │
                                                          └──► ENGINE (pure: generate, validate,
                                                                suggest; no database, no UI)
```

**Why this split:** the engine has no database or UI code, so it can be tested on its own,
always gives the same roster for the same input, and is reused unchanged after every edit
(CLAUDE.md §5). The browser never sees a secret: only server files read the Supabase key.

## One click, end to end (Generate)

1. `components/layout/RosterActions.tsx` (browser) calls `generateRosterAction`.
2. `features/roster/actions.ts` (server) checks the month with Zod.
3. `server/services/rosterService.ts` runs the steps in order:
   - `server/db/monthData.ts` loads the month from Supabase in a few reads (including the company
     settings and last month's tail from `settings.ts` and `rosters.ts`);
   - `server/db/toSchedulerInput.ts` turns rows into engine input;
   - `lib/scheduler/generate.ts` builds the roster; `validate.ts` finds the conflicts;
   - `server/db/rosters.ts` saves the draft through one SQL function (one transaction).
4. The pages refresh; `RosterGrid` and `ConflictPanel` show the result.

## One fix, end to end (Give day off)

1. `components/roster/ConflictItem.tsx` shows the error with its "How to fix" box and links
   (`lib/roster/conflictGuide.ts`).
2. Opening "Fix it: choose a day off" (`DayOffFinder.tsx`, browser) calls `findDaysOffAction`
   → `overviewService.findDaysOff` → `lib/scheduler/suggestDayOff.ts` (engine: tries each day on a
   copy and keeps it only if `validateRoster` shows the error gone and nothing new).
3. **Give day off** (`GiveDayOffButton.tsx`) calls `giveDayOffAction` → `editService.giveDayOff`,
   which works the option out again from fresh data and saves the covers, then the day off
   (`saveManualEdit`, one transaction each).

**Fix all** (`FixAllButton.tsx`) does the same for every error at once: `previewFixAllAction` →
`fixAllService.previewFixAll` → `lib/scheduler/fixAll.ts` (`planFixAll`: the earliest error's
first option that clears it and creates nothing new, applied on a copy, then the next error) shows
the plan; `fixAllAction` → `fixAllService.fixAllErrors` plans again from fresh data and saves it
through `editService.applyChanges`, the same path as one hand edit.

## AI suggestion, end to end (optional, Groq)

1. **AI suggestion** (`components/roster/AiSuggestion.tsx`, browser, inside the How to fix box)
   calls `aiSuggestionAction` with only the conflict's key (`features/roster/actions.ts`, Zod).
2. `server/services/aiService.ts` re-checks the month (`getMonthOverview`), finds the conflict,
   returns a cached answer if it has one, checks the rate limit (`lib/rateLimit.ts`), and builds
   the prompt from the conflict's facts (`lib/ai/explainConflict.ts`, pure).
3. `server/ai/groq.ts` sends it to Groq with the server-only `GROQ_API_KEY` and turns any failure
   into a plain sentence. The answer is shown as text, labelled as AI; nothing in the roster changes.

## The scheduling engine in reading order

`types.ts` → `calendar.ts` (when is cover needed) → `availability.ts` (who is away) →
`weeklyOffs.ts` + `weeklyOffRule.ts` + `workRuns.ts` (offs and days in a row) → `assignWork.ts` (who works where) →
`generate.ts` (runs them in order) → `validate.ts` (finds every conflict) →
`suggestBackup.ts` (who could fill a gap) → `suggestDayOff.ts` (which day off fixes "too many days
in a row") → `fixAll.ts` (plans a fix for every error) → `workload.ts` (each person's share of the month, for the Overview). Helpers: `context.ts`, `plan.ts`, `coverage.ts`,
`employeeChecks.ts`, `compOffs.ts`, `dates.ts`, `describe.ts`, `summary.ts`.

## Files without comments (JSON and plain config)

| File                    | What and why                                                                                                                       |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `package.json`          | Dependencies and scripts (`dev`, `build`, `test`, `test:e2e`, `db:push`, `db:seed`, `db:types`)                                    |
| `package-lock.json`     | Exact dependency versions, so every install is identical. Generated by npm                                                         |
| `tsconfig.json`         | TypeScript settings: `strict` mode and the `@/` import alias                                                                       |
| `vercel.json`           | Runs the server in Mumbai (`bom1`), next to the Supabase database: pages load ~2.5× faster                                         |
| `components.json`       | shadcn/ui settings (style, where components go)                                                                                    |
| `.prettierrc.json`      | Code formatting rules (100-character lines)                                                                                        |
| `.prettierignore`       | Files Prettier skips (generated code, PDFs)                                                                                        |
| `.gitignore`            | Keeps secrets (`.env.local`), builds and `node_modules` out of git                                                                 |
| `.env.example`          | Template of the environment variables, with placeholder values. The real ones are in `.env.local` (your machine) and Vercel (live) |
| `supabase/config.jsonc` | Supabase CLI settings, generated by `supabase init`                                                                                |
| `src/app/favicon.ico`   | Browser tab icon                                                                                                                   |
| `AGENTS.md`             | Notes for AI coding assistants about this Next.js version                                                                          |
| `CLAUDE.md`             | Project rules and the requirements checklist                                                                                       |
| `README.md`             | How to run and test the app, and the answers to the 8 questions                                                                    |
| `docs/`                 | Assumptions, approach, progress, demo script, submission email, this map                                                           |
