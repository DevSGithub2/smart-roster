# Progress log

Every AI session reads this first and continues from "Next step".

---

## Step 0: Read & plan (2026-12-16)

**Built**

- Read the full assessment brief (`docs/AI_Internship_Assessment.pdf`, 7 pages). It agrees with
  CLAUDE.md §2, so no requirement was missing.
- Copied both PDFs from Downloads into `docs/`.
- Wrote `docs/ASSUMPTIONS.md`: 30+ assumptions grouped by calendar, operating rules, employee
  schedule, roles, leaves, hard vs soft, lifecycle and demo, each with where it's configured.

**Checklist IDs progressed:** S3 (assumptions documented; "configurable in app" is done in Step 9).

**Open issues**

- D1–D4 decided 2026-12-16 using the recommended options (see `docs/ASSUMPTIONS.md`).
- Seed numbers in CLAUDE.md §13 don't add up exactly. A fix is proposed in ASSUMPTIONS.md; confirm in Step 3.

---

## Step 1: Scaffold & deploy (2026-12-16) ✅

**Built**

- Next.js 16.5 (App Router, `src/`, TS strict) + Tailwind v4 + shadcn/ui (radix-nova, neutral
  base + indigo accent, dark mode via next-themes) + lucide icons.
- Tooling: ESLint (+ prettier config, `no-explicit-any` = error), Prettier (+ Tailwind class
  sorting), Vitest. Scripts: `dev build typecheck lint test format format:check`.
- Package manager: **npm** (pnpm isn't installed and Node 26 has no corepack; CLAUDE.md allows npm).
- Dashboard shell: `(dashboard)` route group with a sidebar (Plan / Manage sections) and a header
  (month picker, Generate/Validate/Publish placeholders, theme toggle), plus a mobile slide-out menu.
- The selected month lives in the URL (`?month=YYYY-MM`, default `2027-01`), so server-rendered pages can
  read it. Helpers are in `src/lib/month.ts` with tests.
- Overview page (stat-card placeholders + empty state) and placeholder pages for every sidebar link.
- `.env.example` (Supabase + optional Anthropic keys); `.gitignore` excludes `.env*` except the example.
- `README.md` stub with setup and scripts.

**Notes for later steps**

- `next.config.ts` has `cacheComponents: true` (the Next 16 default). Anything reading request data
  (`searchParams`, DB queries) must sit under `<Suspense>`, or use `"use cache"`. The sidebar and
  month picker already follow this.
- `npm run typecheck` runs `next typegen` first, because `LayoutProps`/`PageProps` are generated types.

**Verified:** typecheck ✓ · lint ✓ · tests 4/4 ✓ · format ✓ · `next build` ✓ (all routes static)
· `next start`: `/`, `/roster`, `/employees` return 200, an unknown path returns 404.

**Checklist IDs:** none from §2 yet (infrastructure step).

**GitHub:** public repo https://github.com/DevSGithub2/smart-roster (branch `main`).
The Datastraw PDFs in `docs/` are git-ignored on purpose (third-party documents) and exist only locally.

**Vercel:** project `dev-s7/smart-roster`, connected to the GitHub repo (every push to `main` redeploys).
Public URL: **https://smart-roster-five.vercel.app**. Checked: `/`, `/roster` and `/employees?month=2027-03` return 200
with no login, and an unknown path returns 404. (The `smart-roster-dev-s7.vercel.app` alias sits behind Vercel
Deployment Protection, so always share the `-five` URL.)

Step 1 is done.

**Next step:** **Step 2: Database schema** (Supabase project,
migrations for every table in CLAUDE.md §7, RLS, indexes, typed server client).

---

## Step 2: Database schema (2026-12-16) ✅

**Built**

- `supabase/migrations/20261216120000_initial_schema.sql`: 14 tables, 10 enums, checks, unique
  keys, FK delete rules, indexes, and RLS on every table (no policies, so the public key can access nothing).
  - Small deviations from CLAUDE.md §7, made for safety:
    - `employees.weekly_off_pattern` jsonb became typed `weekly_off_count` + `preferred_off_days weekday[]`, so the DB rejects bad values.
    - Added `coverage_overrides` (date-specific min staff, ASSUMPTIONS C4).
    - Added `custom_days` / `custom_holidays_off` for the `CUSTOM` calendar rule.
    - Added `rosters.published_with_errors` and `roster_entries.note`.
- Supabase project **smart-roster** (ref `pxihcyarblhbfnlnjoca`, region ap-south-1 Mumbai, free
  plan, org DevSGitHub) created via the CLI and linked (`supabase/config.jsonc`). Migration applied with `db push`.
- `src/server/db/database.types.ts` generated from the live schema (`npm run db:types`).
- `src/server/env.ts` (Zod-validated server env, checked lazily) and `src/server/db/client.ts`
  (typed `db()` client using the secret key, guarded by `server-only`).
- Secrets: `.env.local` (git-ignored) holds the URL, secret key and DB password. Vercel has
  `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (marked Secret) for Production and Preview.
- Supabase CLI is a dev dependency. Scripts: `db:push`, `db:types`.

**Verified**

- Locally on Postgres 17 (PGlite): applies cleanly, 24/24 constraint checks pass.
- Live: the secret key reads 14/14 tables and can insert and delete. The public (publishable) key is blocked
  from inserting and reads 0 rows, so RLS works.
- typecheck ✓ · lint ✓ · tests ✓.

**Gotcha:** `supabase projects api-keys` masks secret keys unless you pass `--reveal`.

**Checklist IDs:** R1 and B7 at the data-model level.

**Next step:** Step 3: Seed data.

---

## Step 3: Seed data (2026-12-16) ✅

**Built**

- `src/server/seed/demoData.ts`: the demo dataset as a readable staffing sheet. Dev approved the
  32-person split (4 leads, 4 floaters, 14 + 10 agents). It's described in ASSUMPTIONS.md §9.
- `src/server/seed/buildSeed.ts`: turns the sheet into DB rows with fixed, readable UUIDs, and throws on a typo'd key.
- `src/server/seed/buildSeed.test.ts`: 11 tests that pin the data to the brief (≥30 people, 80/20 split, separate
  and shared processes, multi-brand people, every calendar rule and override, F1/F2 scenarios,
  pending/rejected leaves, unique + deterministic ids).
- Migration `20261216160000_reset_demo_data.sql`: `reset_demo_data(payload jsonb)` truncates and loads all tables in one
  transaction. Only the service role can execute it.
- `scripts/seed.ts` + `npm run db:seed` (tsx, reads `.env.local`).
- Vitest config moved to `vitest.config.mts` (ESM), which removed a Vite warning.

**Verified**

- PGlite: load, then reload gives identical results, and a bad payload is rejected with the existing data unchanged.
  Execute privilege: anon ✗, service_role ✓.
- Live Supabase: `db:seed` loaded 32 employees / 20 brands / 36 brand-processes / 66 assignments.
  Reading it back shows 16/20 single-resource brands. The public key calling reset gets "permission denied".
- typecheck ✓ · lint ✓ · tests 15/15 ✓ · format ✓.

**Note:** every row of one table in the payload must use the same keys. A missing key becomes NULL,
not the column default (documented in the migration).

**Checklist IDs:** A1, A2, A3, A4, S1, S2 (data level; UI comes in later steps). S3 extended (ASSUMPTIONS §9).

**Next step:** **Step 4: Scheduling engine, calendar + availability** (`src/lib/scheduler/types.ts`,
`calendar.ts`; tests for B1–B3, B5).

---

## Step 4: Scheduling engine, calendar + availability (2026-12-16) ✅

**Built** (`src/lib/scheduler/`, pure functions with no I/O)

- `types.ts`: the engine's own input types (`SchedulerInput`, `Employee`, `BrandProcess`, …), kept separate from
  the DB types so a schema change can't silently change scheduling.
- `dates.ts`: UTC-only helpers for `"YYYY-MM-DD"` strings (`weekdayOf`, `addDays`, `eachDay`, `monthDays`).
- `calendar.ts`: the **operating calendar** (B7, first half). `isOperatingDay` (B1–B3 + CUSTOM),
  `requiredStaff` (date override > closed by calendar > weekday rule > default), and
  `buildCoverageRequirements` (date → brand-process → people needed; deterministic order).
- `availability.ts`: the **employee side** (B7, second half). `buildAbsences` gives employee → date → LEAVE /
  COMP_OFF / UNAVAILABLE, using approved leave only, clipped to the month, active employees only.
- `__tests__/`: fixtures + 20 new tests (dates, calendar B1–B5 + CUSTOM + determinism, absences).
- ASSUMPTIONS C4 clarified: a date override applies even on a normally-closed day; `0` closes a day.

**Verified**

- 35/35 tests. A throwaway run on the real demo data gave Lumen CS 31 days, Nimbus CS 28, Orbit CS 23,
  Pebble RET (Mon/Wed/Fri) 12, Orbit 2 on Saturdays, Zest 2 on its 25 Jan sale, and Mondays 36 brand-processes / 37
  people. Pending and rejected leaves were ignored.
- typecheck ✓ · lint ✓ · format ✓.

**Checklist IDs:** B1, B2, B3, B4, B5 (engine level), B7 (both halves modelled separately in the engine).

**Next step:** **Step 5: Engine, generation**. Weekly offs (preference, fairness, coverage-aware,
partial weeks), work assignment with explicit backups (D1), capacity, holiday work → comp-off (D2).
Tests for F1, F2 and determinism.

---

## Step 5: Engine, generation (2026-12-16) ✅

**Built** (`src/lib/scheduler/`)

- `context.ts`: lookups built once per run (primaries/backups per brand-process, sorted; backups
  ordered floater → agent → pod lead).
- `plan.ts`: `RosterPlan`, the grid of cells being filled (off vs on-duty, locked cells, workload).
- `weeklyOffs.ts`:
  - `markDaysWithoutWork`: a day with nothing to cover becomes HOLIDAY or a counted WEEKLY_OFF (E3).
  - `planWeeklyOffs`: per Mon–Sun week (partial weeks under 4 days get no off, E4), picks the cheapest day.
    Costs: gap 100000 ≫ not preferred 500 > backup needed 100 > crowding 1. Agents choose first,
    floaters and leads last.
- `assignWork.ts`: pass 1, primaries cover their own processes (capacity + shift checked); pass 2, listed
  backups fill shortfalls only (D1). Gaps stay gaps.
- `coverage.ts`: `computeCoverage` gives MET / SHORT / UNCOVERED per brand-process per required day (C3).
  It works from entries alone, so it can be reused after edits.
- `generate.ts`: `generateRoster(input, { lockedEntries })` returns `{ entries, coverage, compOffsEarned }`.
- Seed fix: Kora ACC was a 7-day single-person process with no backup (unintended gaps), so it now has Arjun as backup.
  Live DB re-seeded.
- ASSUMPTIONS: added E7 (weekly off still owed in a leave week) and E8 (backups can be called in on holidays,
  never on their off/leave).
- Tests: `generate.test.ts`, 17 new (F1 with/without backup, F2, weekly offs + preference + stub week,
  D7 staggering, B5 Saturday 2, E3, backups never pulled off leave, capacity, shift, comp-off, pending
  leave, locked cells, determinism), plus a demo-data regression. Test helper `__tests__/seedInput.ts`
  maps the seed to engine input.

**Verified**

- Demo data, Jan 2027: 992 entries in ~20 ms, 941/946 coverage cells met. The 5 open ones are exactly the intended
  gaps: Inkwell's 4 Sundays (no backup) and Quill on 22 Jan (Sneha's leave). 0 over capacity. Deterministic.
- Mutation check: with gap cost set to 0, 2 tests fail; with the preference cost set to 0, 3 tests fail. So the tests really bite.
- 52/52 tests · typecheck ✓ · lint ✓ · format ✓.

**Checklist IDs:** C2, C4, B6 (engine level); D7 behaviour in generation (warnings come in Step 6).
Optional §6: fair spread of offs (crowding cost) and preference-based scheduling are built into the cost function.

**Next step:** **Step 6: Engine, validation & suggestions**. `validate.ts` (NO_COVERAGE,
UNDER_MIN_STAFF, OVER_CAPACITY, SHIFT_CLASH, OFF_OR_LEAVE_ON_REQUIRED_DAY, PREFERENCE_VIOLATED,
MULTI_BRAND_GAP) with explanations, `suggestBackup.ts`, and tests for D1–D7.

---

## Step 6: Engine, validation & suggestions (2026-12-17) ✅

**Built** (`src/lib/scheduler/`)

- `validate.ts`: `validateRoster(input, entries) → { coverage, conflicts }`. It works on any roster
  (generated, hand-edited, or stale after a new leave). It reconciles approved absences over WORK cells,
  then reports:
  - coverage gaps, one per gap typed by cause (`OFF_OR_LEAVE_ON_REQUIRED_DAY` / `NO_COVERAGE` / `UNDER_MIN_STAFF`),
    each with a plain-English message (what, why, who could cover);
  - `MULTI_BRAND_GAP` (D5).
- `employeeChecks.ts`: `OVER_CAPACITY`, `SHIFT_CLASH`, `WEEKLY_OFF_MISSING` (errors), and `PREFERENCE_VIOLATED`
  (warning, explains which brand needed them: "client coverage takes priority").
- `suggestBackup.ts`: ranked cover candidates (listed backup → same-pod floater → pod lead → same
  process → other floaters), filtered by availability, capacity and shift. Max 5.
- `describe.ts`: shared wording. `dates.formatDay` ("Sun 10 Jan").
- `generateRoster` now returns `{ entries, coverage, conflicts, compOffsEarned }` by running the same validator.
- `BrandProcess.podId` added to the engine input (for same-pod suggestions).
- Migration `20261217090000_weekly_off_missing_conflict.sql` adds the `WEEKLY_OFF_MISSING` enum value. It was
  tested on PGlite, applied live, and the types were regenerated.
- ASSUMPTIONS §6: documented how conflicts are typed, their severities and the suggestion ranking.

**Verified**

- Demo data: **5 errors** (exactly the planned Inkwell ×4 and Quill gaps, each with suggestions)
  and **20 warnings** (preferences overridden for coverage, plus Sneha's multi-brand impact).
- F1/F3: approving Priya's leave for 20 Jan _without regenerating_ immediately flags Lumen CS + ACC,
  with listed backups first (Arjun can take 2 more, exactly what's needed).
- 16 new tests (D1–D8, F1/F3, F2, suggestion filters, determinism, demo regression): 68/68.
- Mutation check: ignoring newly approved leave → 2 tests fail; ignoring capacity in suggestions → 1 fails.
- typecheck ✓ · lint ✓ · format ✓.

**Checklist IDs:** C5, D1–D8 (engine level), F1–F3 (engine level; UI in Step 10). Optional §6 #1
backup recommendations: done in the engine.

**Next step:** **Step 7: Services & generate flow**. Load the month from Supabase → engine → save draft
roster + conflicts + earned comp-offs; Generate / Validate / Publish server actions; Overview page
with stat cards and the conflict list.

## Step 7: Services & generate flow (2026-12-17) ✅

**Built**

- Migration `20261217120000_roster_persistence.sql`: three transactional SQL functions, callable only
  with the server key. `save_roster_draft` (replace the month's entries + conflicts in one go),
  `replace_roster_conflicts` (save a re-check), `publish_roster` (publish + credit holiday comp-offs).
  Tested on PGlite, applied live, types regenerated.
- Data layer (`src/server/db/`): `monthData.ts` loads a month in 9 parallel queries; `toSchedulerInput.ts`
  maps rows to engine input (pure, tested); `fetchAll.ts` pages past Supabase's 1000-row limit
  (tested with 2,345 rows, i.e. a 2× team); `rosters.ts` reads/writes rosters.
- Engine additions: `compOffs.ts` (holiday comp-offs earned) and `summary.ts` (coverage %, error and
  warning counts, new vs resolved conflicts), both pure and tested.
- Services (`src/server/services/`): `rosterService.ts` runs Generate (keeps hand-edited cells, W2) /
  Validate (re-check + what changed) / Publish (needs confirmation if errors are open, W4).
  `overviewService.ts` builds the Overview's data with a live re-check (W6).
- Server actions (`src/features/roster/`): Zod-validated input, friendly error messages, technical
  detail only in the server log, all pages refreshed afterwards.
- UI: header **Generate · Validate · Publish** buttons are live (spinners, toasts, "Publish anyway?"
  dialog). Overview shows live stat cards, a roster status banner (draft / published / published with
  errors, "data changed since the last check" notice) and the conflict panel. Errors are grouped by
  day with expandable cover options; "Needs decision" is shown when nobody can cover; warnings are
  folded away. Loading skeleton, empty state and an error page with "Try again".
- ASSUMPTIONS: W1 updated, W4–W6 added, L5 clarified (comp-offs credited at publish).

**Verified** (production build run locally against the live database; actions called over HTTP
exactly as the buttons call them)

- Generate on live data: **99.4% coverage (941/946), 5 errors, 20 warnings**, the same as the engine
  tests. Validate straight after: 0 new / 0 resolved. Publish without confirmation → asks first.
- Publish confirmed → "Published with errors", 20 holiday comp-offs credited. Regenerate → back to
  draft, last published time kept.
- **F3 live:** adding Priya's leave for 20 Jan directly in the database (no regeneration) → Overview
  immediately shows "2 new, 0 resolved", coverage 99.2%, Lumen CS/ACC gaps with listed backups first.
  Validate → `newConflicts: 2`.
- Bad input (month `2027-13`, wrong types) and "validate before generate" return friendly messages.
- Demo data reset afterwards; live DB now holds a fresh January draft (992 entries, 25 conflicts).
- **Deployed** (https://smart-roster-five.vercel.app): Overview renders the live roster; Validate and
  Publish actions called on Vercel → 0 new / 0 resolved, Publish asks for confirmation, junk input rejected.
- Tests 81/81 (13 new). Mutation checks: normal rounding instead of rounding down, or a broken
  new/resolved diff, or ignoring the employee in a conflict's identity → tests fail.
- typecheck ✓ · lint ✓ · format ✓ · build ✓ (`/` is partially prerendered; data streams in).

**Checklist IDs:** R4, R6, C1. C3 at summary level (per-day grid in Step 8). D8 and F3 now visible
in the UI. CLAUDE.md §8 step 7 (publish with errors needs confirmation) done.

**Notes:** Vitest now stubs `server-only` (`test/stubs/server-only.ts`) so server helpers can be tested.
Anyone can Generate / Publish on the public demo (P1, no login); `npm run db:seed` resets it.

**Next step:** **Step 8: Roster views**. Shared `RosterGrid` (sticky employee column + date header,
status colours with labels, coverage row per brand-process ✓/⚠/✕) for company, pod, brand, process and
employee views.

## Step 8: Roster views (2026-12-17) ✅

**Built**

- Routes: `/roster` (company), `/roster/pods/[id]`, `/roster/brands/[id]`, `/roster/processes/[code]`,
  `/roster/employees/[id]`, all keeping `?month=`. A view picker switches between them.
- `src/lib/roster/`: pure `buildRosterView(data, scope)` (+ `scope.ts`, `links.ts`, `types.ts`), tested
  on the real demo month. One batched load (`rosterViewService.loadRosterMonth`) feeds every view, with
  the same live re-check as the Overview.
- `RosterGrid` (server-rendered table): sticky employee column and date header, Sundays/holidays
  shaded, today highlighted, status colours always with a text code, red/orange ring on cells with a
  conflict, dotted underline on hand-edited cells, a "Working" count per day, and a coverage row per
  brand-process (✓ / ⚠ / ✕ / · closed) with tooltips naming who covers it.
- Brand view says "Single-resource brand" or "Multi-employee brand (n)" and splits primary vs backup
  people. Employee view adds day counts by status and the assignment list (E5).
- Legend, loading skeleton, empty state (no roster yet) and 404 for unknown ids.

**Verified:** all five views against the live DB (company 32 people / 36 coverage rows; Pod Alpha lead
Meera; Kora multi-employee (3); Lumen single-resource; Inkwell gaps ✕). Company page is 79 KB gzipped.
Tests 89/89 (8 new). typecheck ✓ lint ✓ build ✓.

**Checklist IDs:** R5, E1, E2, E3, E4, E5, E6, C3.

**Next step:** Step 9: management (CRUD) pages.

## Step 9: Management (CRUD) pages (2026-12-17) ✅

**Built**

- One config-driven pattern for every entity: `features/admin/fields.ts` (fields declared once, drawn
  by the form and read back from FormData), `schemas.ts` (Zod, manager-friendly messages),
  `actions.ts` (one save / delete action, entity + id re-checked on the server).
- `server/db/admin.ts`: generic insert / update / delete / list; Postgres refusals (duplicate, still in
  use, out of range) become plain sentences, raw errors go to the log.
- `server/services/adminService.ts`: saving a comp-off with "use on" creates / moves / removes its
  approved comp-off leave (L5). **Reset demo data** restores the seed and regenerates January (P1).
- UI: `AdminSection` (table + Add / Edit side panel + Remove with confirmation) used by 7 pages:
  Employees, Brands, Processes, Pods, Coverage rules (calendars + min staff + weekday rules,
  assignments, date overrides), Leaves & comp-offs (+ unavailable days), Holidays.
- Every save re-checks the roster live (no rebuild), so the Overview and grids show the impact at once.

**Verified:** live DB: comp-off create → leave on 12 Jan, move → 14 Jan, delete → leave removed;
deleting a pod in use and a duplicate holiday give friendly messages; reset → seed + 992 entries. All 7
pages render the seed (32 employees, 20 brands, 36 rules, 67 assignments…). Tests 95/95 (6 new).
typecheck ✓ lint ✓ build ✓.

**Checklist IDs:** R1 (UI), R2, R3, A5, S4, B4–B6 configurable in UI, P1 reset.

**Next step:** Step 10: edit a roster cell, re-validate, show impact, apply suggestion.

## Step 10: Editing & change handling (2026-12-17) ✅

**Built**

- `server/services/editService.ts`: `editCell` (set status + brand-processes for one employee-day) and
  `assignCover` ("Apply suggestion"). Each runs `validateRoster` before and after, saves the cell as a
  manual override (kept on regenerate, W2), saves the new check, moves a published roster back to draft
  (W1) and returns the impact: resolved / new conflicts + the new problems in words.
- Server actions `editCellAction`, `assignCoverAction` with Zod (date must be in the month).
- Grid: every employee cell is a button; one click handler (`GridEditor`) opens `CellEditForm`
  (status, covered brand-processes, "also cover…"). Toast reports what the edit fixed and broke.
- Overview: each coverage gap has "Fix it: choose who covers" with an **Assign** button per
  suggested person; brand-process names link to the brand grid.

**Verified on the live DB** (then reset):

- **F1**: Inkwell Books · CS has no cover on Sun 10 Jan (single-resource, no backup) → suggestion
  "Sameer Desai, floater in the same pod" → Assign → 1 resolved, 0 new, coverage 99.4 → 99.5%.
- **F2**: Kora Activewear, Vikram (CS) on leave 11 Jan → Ananya covers ACC + CS → CS, ACC, NDR all ✓.
- **E7**: giving Priya an extra off on 5 Jan → "2 new: Lumen CS and ACC need 1 person… could cover
  Meera, Arjun…".
- **D2**: putting Sneha on 6 brand-processes → flagged "already at their daily limit".
- **F3**: leave added after generation is flagged without regenerating (Step 7).
- Tests 95/95 · typecheck ✓ · lint ✓ · build ✓.

**Checklist IDs:** R7, R8, E7, F1, F2, F3, D5 (multi-brand gap shown), D8.

**Next step:** Step 11 (optional: CSV export), Step 12 polish, Step 13 docs.

## Step 11: Optional features (2026-12-17) ✅

- **Export CSV** (§6 #5): `GET /api/roster-csv?month=` (button on every roster view). One row per
  employee per day; fields quoted and formula-like text neutralised (CSV injection). 404 if no roster.
- Already covered by earlier steps: **backup recommendations** (§6 #1, `suggestBackup.ts` + Assign),
  **fair weekly offs** (§6 #2, crowding cost spreads offs of people sharing a brand), **preference-based
  offs** (§6 #3, preferred day unless a client needs them, with a warning).
- Not built: AI explanations (§6 #4) need an Anthropic API key; the engine's plain-English messages
  already explain every conflict. Automatic regeneration (§6 #6) deliberately left to the manager (W7).
- Tests 97/97.

## Step 12: Polish & QA (2026-12-17) ✅

- Every route checked on the deployed app (Overview, 5 roster views, 7 management pages, CSV, 404).
- **Performance:** Vercel functions moved from `iad1` (US) to `bom1` (Mumbai, next to Supabase) via
  `vercel.json`: page loads ~2.5 s → ~1 s, CSV 0.5 s.
- Loading skeletons, empty states, error page, 404 in place; status colours always paired with text;
  sticky grid headers; dark-mode variants; keyboard-focusable cells and buttons with labels.
- typecheck ✓ · lint ✓ (0 warnings) · 97/97 tests · format ✓ · build ✓ · no `any`.

## Step 13: Docs & submission (2026-12-17) ✅

- `README.md`: live URL, 3-minute test path, features mapped to checklist IDs, architecture diagram,
  **answers to all 8 questions**, setup, env vars, scripts.
- `docs/APPROACH.md` (approach note), `docs/DEMO_SCRIPT.md` (4-minute video script),
  `docs/SUBMISSION_EMAIL.md` (draft for Dev to send).
- CLAUDE.md §2 checklist ticked for everything working in the deployed app.

**Left for Dev:** record the demo video (P3), add the LinkedIn link (P5) and video link to the email,
rehearse explaining the system (T1), send the email.

## Browser QA on the deployed app (2026-12-17) ✅

- Scripted click-through in a real browser (Playwright, kept outside the repo), 19 steps: Overview,
  Reset, Generate, Validate, F1 Assign cover, company grid, view picker, E7 cell edit, form validation,
  F3 add and remove a leave, admin edit, publish confirmation, CSV, dark mode, phone width, 404.
  **19/19 pass, 0 console errors.** Ends with Reset, so the demo is back at 941/946 (draft).
- Bugs it found, all fixed:
  1. A rejected save wiped what the manager had typed: React 19 resets a `<form action>` after
     submitting. Forms now submit through `onSubmit` + `startTransition`.
  2. The header was 39 px too wide on phones: tighter mobile spacing and a short month label.
  3. Visually hidden "Actions" table headers made `/rules` and `/leaves` scroll sideways on phones:
     the table scroll boxes are now `relative`.
  4. The grid labelled pod leads "pod Lead" (CSS `capitalize` read the name and role as one word),
     and four helpers wrote enum values four ways: now one `humanize()` in `src/lib/labels.ts`.
- No horizontal overflow on any of 10 pages at 360, 390, 768 and 1440 px.
- typecheck ✓ · lint ✓ · format ✓ · build ✓ · tests 101/101.

## Browser tests in the repo (2026-12-17) ✅

- The browser QA is now part of the repo: `e2e/` (Playwright Test 1.66), run with
  `npm run test:e2e`. Dev approved adding Playwright (CLAUDE.md §4 updated).
- 27 tests, plus a setup and a teardown that press **Reset demo data**. Every run starts from the
  seed and leaves the public demo clean, even when a test fails. A console error fails the test.
  - `manager-flow.spec.ts` (in order): generate and validate, F1 assign a backup, E7 edit a cell,
    F3 late leave (including the rejected-save check) and its removal, edit a table row, publish
    with open errors.
  - `views.spec.ts`: every view (E1 company grid with role labels, E2 pod, E3 brand via the
    picker, E4 process, E5 employee), CSV, dark mode, not-found page.
  - `layout.spec.ts`: 11 pages at 360, 390, 768 and 1440 px, plus the phone menu.
- Runs against a local production build (default, port 3100) or any deployment via
  `E2E_BASE_URL`. Both pass 29/29 (27 tests plus setup and teardown): 34 s locally, 46 s against
  the live site.
- Mutation check: putting back three fixed bugs (form reset, table overflow, lowercase role) made
  exactly the matching tests fail (F3, E1 and three page-width tests) and no others.
- Learned while writing them: with Cache Components, Next keeps the page you navigated away from in
  the DOM, hidden with `display: none` (React `<Activity>`), so going back is instant. Checks made
  after a click count only visible elements (`visible()` in `e2e/support.ts`).

## Engine hardening (2026-12-17) ✅

Dev asked whether the scheduling logic is rock solid. To check, a property-based stress test (a
scratch tool, not in the repo) generated random months, teams, brands, calendars, leave and
manager edits, and checked every roster against an independent re-implementation of the rules
(one entry per person per day, absences respected, capacity, shifts, operating days, weekly offs,
truthful coverage, no avoidable gap, comp-offs, determinism with shuffled input, suggestions).
It found three edge cases. None produced a silently invalid roster (the validator flagged each
one), but each made the generator, the validator or the suggestions disagree:

1. A backup who was away the rest of a week could be called in on that week's public holiday,
   leaving them no weekly off (WEEKLY_OFF_MISSING made by the generator itself, 3 in 1,500
   months). Now the holiday stays their day off, and they aren't suggested for it either. One
   shared rule in `src/lib/scheduler/weeklyOffRule.ts` (ASSUMPTIONS E8).
2. Leave approved after generation on a day the saved roster showed as a public holiday: the
   person could still be suggested as cover. `validateRoster` now treats them as away (§6).
3. Regenerating kept a manager's edit even when leave was approved for that day later, so the
   grid showed the person working while coverage counted a gap. Approved leave now wins (W2).

Also: "Apply suggestion" re-checks on the server that the gap is still open and the person is
still a suggestion (the page may be out of date).

- 3 regression tests (they fail on the old engine): 104/104 unit tests, 29/29 browser tests.
- Stress test after the fixes: 1,500 random months (500 with manager edits) pass every check:
  about 894,000 roster entries, 126,000 gap cells and 22,600 applied suggestions re-checked. On
  the old engine the same checks fail 90 of 1,100 months. The demo month's output is identical
  before and after, so the demo script's numbers are unchanged. Double size (64 people, 73
  brand-processes): about 65 ms per roster.

**Next step:** nothing left to build. Dev's items are listed under Step 13 (video, LinkedIn link,
email, rehearsal).

## File header comments (2026-12-17) ✅

- Every source file starts with `[LAYER]`, `What:` and `Why:` lines, to help Dev walk through
  the code in the demo video and interview. Files that already explained themselves (engine, SQL
  migrations) got only the layer tag. Comments only: typecheck, lint, format, 104/104 tests and
  the production build all pass.
- `docs/CODE_MAP.md`: key to the layer tags, the Generate click end to end, the engine in reading
  order, and the JSON/config files that cannot hold comments.

## Code walkthrough doc (2026-12-17) ✅

- `docs/CODE_WALKTHROUGH.md`: a beginner-friendly tour of the whole codebase (glossary, the
  Generate click end to end, database, database code, engine with a worked F1 example, services,
  server actions, frontend, demo data, tests, ten likely interview questions), with links to the
  exact lines. Dev chose a separate doc over detailed inline comments, so the code stays clean for
  reviewers. Every link checked to resolve.

## Detailed comments in the code (2026-12-17) ✅

- Dev asked for explanations inside every file as well as the walkthrough doc. 383 block-by-block
  comments were added across 123 files (engine, database code, services, server actions, pages,
  components, helpers, demo data, tests, config, SQL): what each block does and why.
- Comments only: 578 lines added, 0 code lines changed. Format, typecheck, lint, 104/104 tests and
  the production build pass.
- CLAUDE.md §3 now records this as Dev's exception to "comment the why, not the what", so future
  sessions keep the comments and update them with the code.

## Full audit (2026-12-17) ✅

Dev asked for a check of every doc, the cautions in CLAUDE.md, errors in the code and edge cases.

- **Checks:** typecheck, lint, format, unit tests and production build pass. Security (CLAUDE.md
  §10): no `NEXT_PUBLIC_` secret, `.env.local` never committed, no key in any tracked file, no
  `dangerouslySetInnerHTML`, no `any`, no client file imports server code, RLS on all 14 tables
  with no policies, the 4 SQL functions run only with the server key, Zod on every server action
  and the CSV route, CSV formula injection neutralised.
- **Edge-case probes** (scratch scripts, not in the repo): leap-year February, a month with no
  holidays, no employees, no brand-processes, everyone inactive, 0 or 3 weekly offs, capacity 1,
  min staff 0 or 50, the whole team on leave. No crash, and every gap is reported.
- **Found and fixed:**
  1. Pausing or deleting a brand-process after generation: saved cells still listed it, so it
     counted toward the person's daily limit and read as a second shift ("?"). On the demo month,
     pausing Kora ACC gave 11 false SHIFT_CLASH errors. The validator now drops paused or deleted
     brand-processes, Generate drops them from manual edits, a cell edit saves only active ones
     (a hand-made request can't store made-up ids), and the edit form no longer shows a blank
     tick box for one.
  2. Publish credited comp-offs from the raw saved cells, so someone whose leave for a holiday was
     approved after generation still earned one. It now uses the reconciled roster
     (`reconcileRoster`, the same one the validator judges).
  3. Docs: `CODE_WALKTHROUGH.md` line links pointed a few lines off after the inline comments were
     added. All 133 links and 30 line mentions were moved, each checked to point at the same code.
     `CODE_MAP.md` no longer lists `globals.css` as uncommented. ASSUMPTIONS §6 and W5 record the
     two rules above.
- 3 regression tests (each fails on the old code): 107/107. The demo month's output is
  byte-identical before and after, so the demo script's numbers are unchanged. Browser tests were
  not re-run: they reset the live demo.
- **Open question for Dev:** the grid and the CSV show the saved cell. Someone whose leave was
  approved after generation still shows as working (with a red conflict ring, and the gap in the
  coverage row) until the roster is regenerated or edited. Showing the leave instead is a small
  change.

## Independent engine check and live-site review (2026-12-17) ✅

Dev asked whether the rules and the deterministic logic really work, to tell a backend problem
apart from a confusing frontend.

- **Independent checker** (scratch script, not in the repo): its own calendar and rule code, not
  the app's validator. 15 rules checked on every roster: one entry per person per day, approved
  absences never worked, pending/rejected leave ignored, work only on assigned brand-processes on
  open days (calendar rules, holidays, weekday and date overrides), daily capacity, one shift per
  day, weekly offs, every gap reported as an error (no silent gaps, no false alarms), no gap left
  that a free assigned person could fill, suggestions only free people, comp-offs exactly for
  holiday workers, preferences only warnings, validate() = generate().
- **Results:** demo data for Jan, Feb, Mar, Dec 2027 and Feb 2028 pass (January: exactly the 5
  planned errors, 5 suggestions each). Determinism: 45/45 shuffled inputs gave byte-identical
  output. Stress: 300 random teams up to 70 people / 45 brands (~290,000 cells) pass; slowest run
  0.1 s.
- One finding was the checker's, not the engine's: a person away all week except a public holiday
  they have off gets no separate weekly off. They work no day that week, so the rest rule holds.
- **Live site:** screenshots of every page, roster view, form and dialog, dark mode and phone size
  (read-only; nothing saved). All render correctly. The live January roster had been edited and
  published (0 errors); press Reset demo data before recording the video.
- **Dev's feedback:** the Overview (errors vs warnings) and Generate / Validate / Publish were
  confusing; Publish does not create a new plan or send anything. Next: proposed frontend
  explanations (how-it-works box, clearer button messages, tooltips) and, optionally, the checker
  as a permanent test. Waiting for Dev's choice.

## The app explains itself (2026-12-17) ✅

Dev found the Overview and Generate / Validate / Publish confusing ("what got posted when I clicked
Publish?"). The engine was proven correct (entry above), so the fix is wording, not logic.

- **How it works** box at the top of the Overview (`components/overview/HowItWorks.tsx`): set up →
  Generate → fix red errors → Publish, each with what it does.
- **Status banner** says what Draft and Published mean: draft = not final; published = the official
  roster, nothing emailed, share with Export CSV, any later edit makes it a draft again.
- **Conflict panel** explains red errors (a client not covered or a hard rule broken; fix before
  publishing) and orange warnings (an employee's wish not met; roster still valid).
- **Buttons:** hover tips on Generate, Validate, Publish. The toasts now say what changed and what
  to do next (Publish: "This is now the official roster. N people earned a comp-off … Nothing is
  emailed"). The toast titles the browser tests look for are unchanged.
- **Leave shows at once (Dev's open question from the audit):** the roster views and the CSV show
  `reconcileRoster(input, saved)`, so a leave approved after generation shows as Leave instead of
  "working" with a red ring. Saved cells are unchanged (ASSUMPTIONS W7). New unit test (108/108)
  and a new check in the browser test `manager-flow.spec.ts` (F3).
- Checked: format, typecheck, lint, 108/108 unit tests, build, and screenshots of the new Overview,
  a tooltip and the phone layout. Browser tests not re-run (they reset the live demo).

## Notification bell (2026-12-18) ✅

Dev asked for notifications with a history, top right, stored in the database (Dev chose the
database over browser-only, and approved the production migration).

- **Database:** migration `20261218090000_activity_log.sql` (applied to Supabase): table
  `activity_log` (kind, tone, title, detail, month, read_at), RLS on, server key only. Types
  regenerated (`database.types.ts` header restored).
- **Recording:** `recordActivity` (activityService) after Generate, Validate, Publish, cell edit,
  assign cover, every management add / edit / remove, and reset. Names are looked up from ids;
  wording is the pure, tested `describeActivity` (`lib/activity.ts`). It never throws, so a
  notification problem can't fail the action. Only the newest 200 entries are kept.
- **Bell:** `NotificationBell` (server, `connection()` so it is read per request) +
  `NotificationMenu` (client): unread badge, newest 30 entries with icon / colour / time, links to
  the month, "Mark all read". Refreshes by itself after every action (`revalidatePath`).
- **Phones:** the header had no room at 360 px, so the dark-mode button moved into the slide-out
  menu below `sm`. Checked 360 / 390 / 768 / 1440 px on 3 pages: no sideways scroll.
- Tested: 113/113 unit tests (5 new), typecheck, lint, format, build; on a local build against
  the live database: Validate added an unread entry, Mark all read cleared it, no server errors.
  Browser test `manager-flow` now checks the badge (not run: it resets the live demo).
- Docs: ASSUMPTIONS W8, CLAUDE.md §7 data model, README features, walkthrough 2.5 / 5.6 / 7.3b.

## Notes instead of orange warnings; new Generate icon (2026-12-18) ✅

Dev's feedback: orange "warnings" looked like an alarm although the roster is still valid, and the
Generate icon (sparkles) was unclear for the most-used button. Dev chose the options below.

- Soft rules (severity `warning` in the engine, unchanged) are shown as grey **Notes** with an ⓘ
  icon: badge, conflict panel text ("Notes: for information only… no action needed"), card
  ("19 notes (no action needed)"), grid ring (grey), legend ("Has an error" / "Has a note"),
  toasts and notifications. Only red is an alarm. Orange stays for real problems: "Published with
  errors", short-staffed coverage, an edit that caused new conflicts.
- Generate uses the **calendar-cog** icon (header, How it works, notifications).
- Docs: CLAUDE.md §12 colours, README, DEMO_SCRIPT ("20 notes"), walkthrough. 113/113 tests,
  typecheck, lint, format, build; screenshots of Overview, grid, legend and phone header.
- Follow-up: the bell's unread badge was red, and Dev read it as "1 error remaining". It is now
  purple (the app's main colour); red only ever means an error.

## Bell and banner fixes from Dev's screenshot (2026-12-18) ✅

Dev's flow (from the activity log): Reset → 5 errors → assigned 5 covers → Generate (0 errors,
covers kept) → Validate. The logic was right; three things on screen were not:

- The unread badge sat on top of the bell, hiding it; it now sits on the bell's corner.
- The count stayed until "Mark all read". Opening the list now marks everything read (like most
  apps); the entries that were new keep their dot until the list closes. "Mark all read" removed.
- The draft banner said "Fix the red errors below" with 0 errors. It now says "there are no
  errors. Press Publish…" (or "Fix the N red errors" when there are some).
- Tested on a local build against the live database: 1 unread → open (dot shown, "1 new") →
  close (badge gone) → reopen (no dots) → reload (still read). No server errors. 113/113 tests.

## Margins and the colour key (2026-12-18) ✅

Dev's feedback from screenshots: uneven margins, and the key to the symbols should be above the
grid.

- Pages are full width with the header's side padding (`PageShell`: no `max-w-7xl`), so the page
  edges line up with the month picker and the buttons, and all 31 days fit on a laptop screen.
- The header is solid (no see-through blur), so scrolled text no longer shows behind it.
- The Legend is a "Key" bar right above the grid, in two aligned rows: Cells (statuses, error and
  note rings) and Coverage rows (covered, short, uncovered). The grid table fills its card.
- Checked on a local build: screenshots of Roster, Overview, Employees and a scrolled header at
  1640 px and the phone roster at 390 px; no sideways scroll at 360 / 390 / 768 / 1024 / 1440 /
  1920 px on 4 pages. 113/113 tests, typecheck, lint, format, build.

## View picker dropdowns (2026-12-18) ✅

Dev's screenshot: the pod list opened on top of its box, a few pixels to the right, and the
Export CSV button was smaller than the dropdowns beside it.

- The view and item lists (`RosterViewPicker`) now open **below** their box (Radix "popper"
  mode), left edges lined up, exactly the box's width, 4 px gap, padding inside the list, and at
  most 320 px tall (the 30+ employee list scrolls).
- Export CSV uses the default button size, so all three controls are 32 px tall with the same
  text size.
- The lists close without a fade-out. Next.js keeps the previous page hidden for the Back button;
  with a fade-out, pressing Back replayed it and would flash the old list. Checked: the hidden
  copy is never visible and is gone the moment you go back.
- Checked on a local build: measured box vs list (same left edge and width) for the pod and
  employee lists at 1440 px and the brand list at 390 px (no sideways scroll); screenshots
  reviewed.

## Filters on every Manage page (2026-12-18) ✅

Dev asked for a dropdown on every Manage page and chose "filter above each table".

- Every Manage table has filter dropdowns in the same style as the Roster picker, with "Showing 8
  of 32" and **Clear** while a filter is on:
  - Employees: pod, role. Brands: pod. Processes: brand (the processes it runs). Pods: employee
    (their pod).
  - Coverage rules: brand and calendar; Assignments: brand and employee; date overrides: brand.
  - Leaves, comp-offs, unavailable days: employee. Holidays: month (in date order).
- Choices come from the table's own rows, so a choice never shows an empty table; a choice whose
  last row was removed falls back to "all". Filtering happens in the browser (instant, nothing
  saved) and survives saving an edit.
- Pieces: `lib/tableFilter.ts` (pure logic, 6 unit tests), `components/admin/FilteredTable.tsx`
  (filter bar and rows), `AdminSection` takes a `filters` list, `components/layout/listBelow.ts`
  (how every dropdown list opens, shared with the Roster picker). Each filter bar is a group named
  after its table, so a screen reader can tell apart the several "Filter by brand" on one page.
- Checked on a local build against the live database (read-only, nothing saved): one choice per
  filter on all 7 pages (e.g. Employees by Pod Beta 32 → 8 rows, Assignments by Copper Cookware
  67 → 4), Clear restores every row, no browser or server errors, no sideways scroll at 360 / 390
  / 768 px. 119/119 tests, typecheck, lint, format, build.

## Mark read in the notification bell (2026-12-18) ✅

Dev asked for a mark-read feature and chose "per item + Mark all read".

- Opening the list no longer marks anything read. Each unread entry has a dot (left) and a **✓**
  button (right) that marks just that one read; opening an entry (its month) marks it read too;
  **Mark all read** in the header clears them all. The ✓ and Mark all read keep the list open.
- The change shows at once (`useOptimistic` with `markReadLocally` in `lib/activity.ts`, 3 new
  unit tests) while the server saves it; if saving fails it snaps back with an error toast.
- One server action `markNotificationsReadAction(id | null)` (Zod: a uuid or null) →
  `markNotificationsRead` → `markActivityRead` (one entry by id, or all unread).
- Keyboard and screen readers: the ✓ and Mark all read are menu items (arrow keys reach them),
  labelled "Mark as read: <title>"; unread titles are read out with "New:".
- Browser test (`e2e/manager-flow.spec.ts` C1) now opens the bell, checks the ✓ is there, and
  marks all read.
- Checked on a local build against the live database (only read flags and 4 "Roster re-checked"
  entries from Validate): open keeps 3 unread → ✓ makes it 2 at once and after reload → opening an
  entry goes to January and makes it 1 → keyboard's first stop is Mark all read → Mark all read
  makes it 0 at once and after reload; phone 390 px fits; no browser or server errors.
  122/122 tests, typecheck, lint, format, build.

## Fixes from the code review (2026-12-18) ✅

An external review of commit `e8bcc07` listed 7 issues. Dev asked for all of them to be fixed end to
end, with tests and clean structure. Decisions taken (and why) are in ASSUMPTIONS E9 and D5.

**1. A solo brand left uncovered because a surplus primary used up capacity** (`assignWork.ts`).
Work is now assigned in three passes per day (primaries to the minimum, backups to the minimum,
extra primaries last) and the **scarcest brand-process goes first**. 7 tests in
`__tests__/assignOrder.test.ts` (5 fail on the old engine, 2 guard against regressions). On 4,000
random small teams the new order left 12% fewer person-days uncovered (55,604 → 48,935); it was
better in 532, worse in 14, identical in 3,454. It is still a greedy heuristic, not an exact solver.

**2. A backup could not cover on their own brand's closed day.** A backup's closed own day is now left
undecided instead of being forced to a weekly off, so they can cover on Sundays. If nobody needed
them, `settleIdleClosedDays` turns it into their weekly off afterwards (as for non-backups).

**3. Weekly offs planned in id order.** People are now planned **most constrained first** (no real
choice, then fewest days that cost the client nothing), backup-only people last. Ties between days
no longer go against a backup who wants that day off (`backupWantedOff`).

**4. No limit on days in a row.** New hard rule (ASSUMPTIONS E9, D5): at most 6 in a row by default,
a company setting editable on the Coverage rules page (2–14), a red `TOO_MANY_CONSECUTIVE_DAYS`
error. Days at the end of last month count (from that month's saved roster). The generator avoids a
long stretch when it can (including look-ahead to the end of the month and holidays that would join
two stretches), but coverage still wins; the stretch is then reported, never hidden.
New: `workRuns.ts`, `server/db/settings.ts`, `CompanyRulesCard`, migration `work_run_limit` (+ a
one-line follow-up fix, see below). Tests: `workRuns.test.ts` (12), `workRunLimit.test.ts` (12),
settings form tests, a converter test, and one browser test that changes the limit.

**5. A cell edit was three separate writes with no protection against two managers at once.**
`save_manual_edit` does the cell, the conflicts and the draft status in one transaction and refuses
an edit made from an older page (`rosters.version`, SQLSTATE `40001`). The page sends the version it
was drawn from; the manager is told to reload. `editService.test.ts` (5 tests) + a browser test.

**6. Setting someone to work on an approved-leave day was saved and then silently ignored.** It is
now refused with the reason (`assertNotAway`). Unit and browser tests.

**7. No login on the public write actions.** Left as designed for the public demo (P1); the plan
(Supabase Auth, manager and pod-lead roles, a role check at the top of every server action) is in the
README.

**Also fixed on the way:** the phone header (360 px) had no right padding, so the bell badge caused a
sideways scroll in 11 layout tests (`MonthPicker` label `min-w-24` → `min-w-20`).

**What the demo month looks like now** (January 2027): 941 of 946 required days covered (99.4%),
**6 errors** (Inkwell's 4 weekly offs, now on Wed 6, 13, 20 and Tue 26 Jan instead of Sundays; Quill
on Sneha's leave; and Nikhil Verma's 8 days in a row, which cannot be avoided because nobody else can
staff his brand before Sun 10 Jan) and **45 notes** (was 20: with at most 6 days in a row, many
Sunday preferences cannot be kept from the 1st of a month, and each note says so).

**A bug the browser tests caught:** the first version of the migration ran
`update company_settings set …` with no `WHERE` inside `reset_demo_data`. The database refuses that,
so "Reset demo data" failed on production. A local test database does not enforce the rule, so the
local test passed. Fixed by `20261218160000_fix_reset_company_settings.sql` (one line: `where id`),
applied with Dev's go-ahead. Lesson: migration tests need the real server's guards.

Production migrations applied today (each with Dev's explicit go-ahead): `roster_edit_transaction`,
`work_run_limit`, `fix_reset_company_settings`.

Checks: typecheck, lint, format, 167 unit tests, 32/32 browser steps (30 tests plus reset before and
after) against the live database.

Docs updated: README (numbers, how it works, Q2/Q5/Q8), ASSUMPTIONS (E9, D5, demo table),
DEMO_SCRIPT (numbers, Wed 6 Jan, who to assign), CODE_WALKTHROUGH (sections 2.6–2.7, 3.4–3.6, 4.7–4.10, 5.2,
every line link remapped), CODE_MAP, CLAUDE.md (data model and conflict types).

Open / next (from the review fixes): a one-off "carry over" gap: with no roster for last month, nobody carries days in (so
the 1st of the first month ever generated starts at 0); the exact-solver swap (CP-SAT behind the same
`validateRoster`) is the next step if the heuristic is not enough at 2× size.

## Days-off guide on the Holidays and Leaves pages (2026-12-18) ✅

Dev asked "how do I assign a holiday to my employee?". The app has no per-person holiday on
purpose (a public holiday is company-wide, ASSUMPTIONS T4; one person's day off is a leave), but the
screens did not say so.

- `components/admin/DaysOffGuide.tsx`: a plain-text box, "Which kind of day off?", with the five
  kinds: weekly off (automatic), public holiday (everyone, by brand's calendar), leave (one person,
  approved only, best before Generate), comp-off (owed for holiday work), unavailable day (one day).
  Each says who it is for and where it is entered.
- Shown at the top of **Holidays** and **Leaves & comp-offs** through a new optional `intro` prop on
  `AdminPage` (outside the Suspense, so it appears at once). Both page descriptions now say
  "company-wide" vs "one person's time off".
- Text only: no data, logic or engine change; browser-test selectors unaffected.
- Checked: format, typecheck, lint, 167/167 unit tests, build; on a local build (read-only)
  screenshots of both pages at 1440 and 360 px, no sideways scroll, no console errors.

## Every error has a fix: Give day off, fix links, search, Guide page (2026-12-18) ✅

Dev asked: make every feature easy to reach; simulate the Overview's errors, fix them and check
that the roster follows; make the UI understandable to anyone using it or explaining it; add a
search bar to every Manage page; and let each error on the Overview lead to the exact page where it
is fixed, so the roster can be published properly.

**Built**

- **Give day off** (`lib/scheduler/suggestDayOff.ts`, engine, pure): the fix for "too many days in
  a row" and "weekly off missing". It tries each working day of the stretch (or week) on a copy,
  adds the best cover for the person's work that day (same ranking as `suggestCover`), and keeps a
  day only if `validateRoster` shows the error gone and **no new error**. Up to 3 options.
  `editService.giveDayOff` works the option out again from fresh data, then saves the covers first
  and the day off last, one transaction each: `saveManualEdit` now returns the new roster version,
  so the saves chain. Every edit now goes through `applyChanges` (was `applyEdit`).
- **How to fix + links** on every conflict (`lib/roster/conflictGuide.ts`, pure): one sentence of
  advice plus links to the exact page: the brand's roster on that day, highlighted (`?day=`); the
  person's roster with the cell open (`&edit=`); the Leaves page searched for the person (`?q=`);
  Coverage rules searched for the brand, to add a backup; the company days-in-a-row limit
  (`#company-rules`). `ConflictItem.tsx` was split out of `ConflictPanel.tsx`; `DayOffFinder.tsx`
  loads the options when opened and `GiveDayOffButton.tsx` applies one.
- **Search** on every Manage table (`FilteredTable.tsx`, `matchesSearch` in `lib/tableFilter.ts`,
  `lib/nodeText.ts`): it searches what the row shows (names, not ids), every word in any order,
  ignoring case and accents, with "Showing X of Y", Clear and a no-match row; `?q=` fills it from
  a link.
- **Guide page** (`/guide`, sidebar under Plan; "New here? Take the 5-minute tour" on the
  Overview): the idea in one picture, a 10-stop tour of the demo month with requirement IDs and a
  button to each place, how the engine decides (automatic vs the manager), and a glossary of every
  word and symbol.

**Simulated and fixed on the demo month:** all 6 errors fixed from the Overview alone (Assign cover
for Inkwell Books · CS on 6, 13, 20 and 26 Jan and Quill Stationery · CS on 22 Jan; Give day off for
Nikhil Verma) → "No errors", 946 of 946 covered, and Publish went through with no confirmation.
Then a late leave (Priya Sharma, 20 Jan) → 2 new gaps → assigned → no errors again. Nikhil's
stretch was not unavoidable after all: the generator only places the weekly offs a week owes (the
3-day week of 1–3 Jan owes none, E4) and only uses listed people (D1). A manager can give an extra
Sun 3 Jan off, with Farhan Qureshi (the listed backup) covering Copper Cookware · CS.

**Performance finding:** the first version worked out the day-off options for every such error on
every Overview load: about 0.1 s at the default limit of 6, but 10–17 s with the limit set to 4, 3
or 2 (88–141 errors). The options are now worked out only when the manager opens "Fix it: choose a
day off".

**Checks:** format, typecheck, lint, 187 unit tests (20 new), build. Browser tests: 40/40 steps on
the first version; after the on-demand change, one full run had a failure because someone pressed
"Reset demo data" on the live site mid-run (activity log, 13:53 UTC), not a code fault, and
`fix-everything.spec.ts` then passed 10/10. Screenshots at 1440 and 390 px, no console errors.

**Checklist IDs strengthened:** C5 and D8 (each error says what to do and links there), R7/E7, R8/F3
(the late-leave fix flow), A5/S4 (search on Manage tables), E6, T1 (the Guide helps explain it).

Docs updated: README, ASSUMPTIONS (W9, E9 demo row), APPROACH, CODE_WALKTHROUGH (4.11b, 5.2, 5.3,
6.1, 6.2, 7.4b, 7.5–7.8, 9, 10; line links remapped), CODE_MAP, DEMO_SCRIPT (optional scene 6b),
VIDEO_SCRIPT, CLAUDE.md §12.

**Next step:** record the demo video (P3), add the LinkedIn and video links (P5), send the
submission email. Optional: Explain with AI.

## Instant roster tooltips (2026-12-18) ✅

Dev: hovering a roster cell took 2–3 seconds to show what the person is doing. The grid used the
browser's `title` tooltips, whose delay a page cannot change. Now each cell carries its text in
`data-tip`, and `components/roster/GridTooltip.tsx` (one client wrapper, one listener for the whole
grid, no JS per cell) shows it at once on hover or keyboard focus, above the cell (below it near the
top), and hides it on scroll or when the pointer leaves. Cells and coverage symbols got an
`aria-label` with the same text, so screen readers keep it. Checked: typecheck, lint, 187 unit
tests, build; in Chromium the tooltip appeared about 90 ms after hovering (screenshot checked);
browser tests 40/40 (one earlier run had a one-off timeout on a slow database moment; that test then
passed 5 out of 5).

## Check against the assessment PDF (2026-12-18)

Dev asked for a full check of the project against `docs/AI_Internship_Assessment.pdf`. Every
page of the live app answers 200: Overview, Guide, all 7 Manage pages, the company view, all four
pod/brand/process/employee views (each process code), and the CSV export. The GitHub repo is public,
with README, setup steps, `.env.example`, and all 8 "Tell us how you think" answers;
`docs/APPROACH.md` is the approach note. The seed tests assert the sample-data rules (30+ people, ~80%
single-resource brands, separate- and shared-process brands, F1 and F2 cases).

- **Added a test (188 unit tests now):** PDF §3F also names "brands may introduce new operating
  requirements". Raising Bloom Baking Co · CS to 2 people after generation is flagged on every day it
  runs with one, with people who could join. It already worked; now a test proves it.
- **Gap found:** if an approved leave is **cancelled** after generation, the saved roster still
  shows that person on leave and nothing flags it (Priya Sharma's 18 Jan leave removed → cell stays
  Leave, no note). The manager can edit the cell or regenerate, but the app doesn't say so. Fix
  options put to Dev.
- **Still Dev's:** demo video (P3), LinkedIn link (P5), sending the email. Optional and not built:
  AI explanations of conflicts (bold in the PDF's optional list), plan comparison, approval
  workflow.

## Cancelled leave frees the person; PDF check gaps closed (2026-12-18) ✅

Dev asked to fix every gap from the PDF check except the demo video and the LinkedIn link.

- **Cancelled leave (PDF §3F "approved leaves may change"):** `reconcile` in `validate.ts` now
  works both ways. A Leave, Comp-off or Unavailable cell the generator wrote whose record is gone
  (deleted, or no longer approved) frees the person at once, without regenerating: a holiday on a
  public holiday, otherwise working with nothing assigned ("•", free to cover). Nothing is assigned
  automatically; a cell the manager set by hand is kept. What follows is checked as usual: deleting
  Priya Sharma's 18–19 Jan leave makes a 12-day stretch, flagged with the Give day off fix.
  ASSUMPTIONS L7.
- **Requirement change after generation:** already worked; a unit test now proves it (previous
  entry).
- Tests: 192 unit tests (5 new: cancelled leave ×4, raised requirement), 39 browser tests (new:
  delete a leave on the Leaves page → the roster cell is free → the Overview flags the stretch with
  its fix); 41/41 browser steps. `workRunLimit.test.ts` now puts its leave and comp-off on record,
  as the generator always does.
- Not built, by choice (optional in the PDF): AI explanations (needs Dev's Anthropic API key in
  Vercel; Dev to decide), plan comparison and approval workflow (the PDF puts reliability first).
- Docs: README (Q2 now covers every kind of change; counts), ASSUMPTIONS L7, APPROACH, CODE_WALKTHROUGH
  4.x reconcile, VIDEO_SCRIPT counts.

**Next step:** Dev records the demo video and adds the LinkedIn and video links.

## AI suggestion with Groq (2026-12-18) ✅

Dev chose Groq (free tier) over the Claude API to avoid cost; CLAUDE.md §4, §6, §10 and §12 were
updated first. PDF §6 optional "AI-assisted explanations of scheduling conflicts".

- **AI suggestion** button in every error's How to fix box (`components/roster/AiSuggestion.tsx`).
  The answer appears in a box labelled "AI suggestion", with a line saying it was written by AI and
  can be wrong; the engine's fixes above it stay the checked ones.
- The browser sends only the conflict's key (`aiSuggestionSchema`, max 300 chars).
  `server/services/aiService.ts` re-checks the month, finds the conflict, and sends Groq only its
  facts, built by `lib/ai/explainConflict.ts` (pure; each field capped; at most 5 cover options).
  Answers are cached per conflict; 10 AI calls a minute per server instance (`lib/rateLimit.ts`).
- `server/ai/groq.ts`: plain fetch to Groq's OpenAI-compatible endpoint, server-only `GROQ_API_KEY`,
  optional `GROQ_MODEL` (default `llama-3.3-70b-versatile`), 15-second timeout, a plain sentence
  for every failure (no key, quota used up, no answer). `ANTHROPIC_API_KEY` removed from the env.
- Tests: 202 unit tests (10 new: prompt, caps, cleaning, rate limit; service with Groq stubbed:
  only that conflict's facts sent, cache, no key, quota, stale key). Browser tests 40 (42/42 steps):
  the button answers or says why not. The real Groq answer could not be tested here (no key):
  check it once on the live site after adding the key.
- Built on branch `feat/explain-with-ai`; restore point tag `v1.1-before-ai`.

**Dev to do:** Vercel → Project → Settings → Environment Variables → add `GROQ_API_KEY`
(Production), then redeploy; press AI suggestion on the Overview to check.

## AI suggestion: model fallback (2026-12-18) ✅

On the live site Groq refused the default model (`llama-3.3-70b-versatile`: "does not exist or
you do not have access to it", found with `vercel logs`). `server/ai/groq.ts` now heals itself: on a
"model not found" refusal it reads the models the key can use (`GET /openai/v1/models`), picks a chat
model (preferred list first, never a speech or safety model), remembers it, and retries once. The
GPT-OSS reasoning models get `reasoning_effort: "low"` and more token room. `GROQ_MODEL` still
overrides the first choice. Tests: `groq.test.ts` (model picking), a fallback case in
`aiService.test.ts`.

## AI suggestion: per-visitor limit and one retry (2026-12-18) ✅

Dev asked after a review of the AI service's fault tolerance and rate limits.

- **Per-visitor limits** (`createKeyedRateLimiter` in `lib/rateLimit.ts`): each visitor (IP address
  from `x-forwarded-for`, kept only in memory, never stored or logged) may ask 20 times a minute,
  checked **before** any database work, and cause 5 real AI calls a minute; the whole site may
  cause 20 (was one shared limit of 10). Cached answers stay free. One busy visitor no longer blocks
  everyone else.
- **One automatic retry** (`groq.ts`): after a timeout (now 12 s per try), no connection, or a Groq
  5xx, it waits 0.7 s and tries once more. A 4xx (including the 429 quota refusal) is not retried.
- Tests: per-visitor counting; the service answers after a 503 then 200 (2 calls), does not retry a
  429 (1 call), and lets visitor B in when visitor A hits 5 while A's cached answers stay free.
- A bug the repeated browser test found: without a key, each click still counted toward the
  visitor's 5 AI calls, so the 6th click said "asked 5 times" instead of "not set up". The key is now
  checked first (`requireGroqKey`), and a test clicks 7 times without a key.
- Still per server instance (in memory): a production app would keep the counts in the database.
- Checks: 211 unit tests, build, 42/42 browser steps; the AI browser test 8/8 in a row.

## Git history: commit messages cleaned (2026-12-18) ✅

At Dev's request, the co-author line was removed from all 60 commit messages and `main` and both tags
were force-pushed. The code is unchanged (same file tree), but every commit has a new ID: the IDs in
this file and in `SESSION_HISTORY.md` are updated to match. A local branch, `backup/before-rewrite`,
keeps the old history and is never pushed. New commits carry no co-author line.

## Submission prep: demo script, README, CLAUDE.md (2026-12-18) ✅

- `docs/DEMO_SCRIPT.md` is now the one 5-minute script to record: the four must-shows from the
  brief plus the five views, AI suggestion, a hand edit, publishing, the Manage pages, the Guide and
  a security summary, with "If a reviewer asks" answers. `docs/VIDEO_SCRIPT.md` is now interview notes.
- README: an at-a-glance table, a **Security and code quality** section (each claim checked: 16/16
  tables with RLS, no `any`, `npm audit` 0 vulnerabilities), a project structure map, current numbers.
- CLAUDE.md: a "Current state" section (what is done, what is left for Dev, standing rules) and §6
  marked done. AGENTS.md points to CLAUDE.md.

## Fair share, rule book and searchable dropdowns (2026-12-18) ✅

Dev asked for a full check against the PDF screenshots and for the rules, fairness and change
handling to be precise and visible. Two Claude sessions shared the work (no file overlap).

- **Fair share of backup days (§6):** `assignWork.ts` asks backups of the same kind (floaters, then
  agents, then pod leads) in order of fewest call-in days so far this month, ties by id
  (ASSUMPTIONS E10). Demo month unchanged: 99.4%, 6 errors, 45 notes.
- **Fair share of work card (Overview):** pure `lib/scheduler/workload.ts` + `WorkloadCard.tsx`:
  work-day spread, backup spread, holidays worked, and a folded per-person table (worked, weekly
  offs, away, holidays off/worked, backup days, longest run with days carried in; over the limit in
  red).
- **Guide:** new `GuideRules.tsx` (every hard rule and preference with its exact value, where to
  change it, what shows if broken; the cost ladder that decides a clash) and `GuideChanges.tsx`
  (five ways work is shared fairly; nine kinds of change and what the app and the manager do).
- **Searchable dropdowns** (other session, commit 31492a1): `SearchSelect.tsx` in the Manage forms,
  the cell editor and the view picker.
- Tests: 215 Vitest (4 new: rotation, kind order, workload counts, demo spread).
- Next: Dev records the video, adds the video and LinkedIn links, sends the email.

## Roster assistant (2026-12-19) ✅

At Dev's request: an **Ask** button on every page opens a chat about the selected month.

- `src/lib/rules/ruleBook.ts`: the Guide's rule book moved here, so the Guide and the assistant use
  one source of rules.
- `src/lib/ai/assistantFacts.ts` (pure): builds the fact sheet per question: rules, the month's
  numbers, open errors, then the day-by-day roster of the people, brands and days the question
  names (runs of identical days joined), leave, every brand's calendar and staff, the team, notes.
  Capped at 14,000 characters (about 3,500 tokens) to fit the free Groq quota.
- `src/lib/ai/assistantPrompt.ts` (pure): instructions (answer only from the facts, say when unsure,
  never claim a change, treat the question as a question), facts, last 6 turns, the question.
- `src/server/services/assistantService.ts` + `src/features/assistant/`: Zod-checked action, limits
  of 6 questions a visitor and 12 for the site per minute, read only.
- `src/components/assistant/AssistantChat.tsx`: the chat panel, with suggested questions.
- Tests: 13 new unit tests (fact sheet, prompt, service) and 1 browser test (`e2e/assistant.spec.ts`).
  228 unit tests pass. The browser suite was not run here: someone was using the shared demo data.

## Compact view (2026-12-19) ✅

At Dev's request (less scrolling): on screens 1024 px and wider the whole app is drawn at 90% (root
font size; Tailwind's rem sizes scale with it), phones unchanged. The Overview's "How it works" is
one line, with "What each step does" folded. The Guide has an "On this page" bar that jumps to each
section. At 1366 × 768 the Overview went from about 3.5 screens to 2.6.

## Fix all errors (2026-12-19) ✅

At Dev's request: a **Fix all** button above the Overview's error list.

- `src/lib/scheduler/fixAll.ts` (pure): `planFixAll` takes the earliest open error, tries the
  engine's own fixes in ranked order (cover candidates, or `suggestDayOff`) on a copy of the
  roster, and keeps the first that clears it and creates no new error; then the next error. An
  error with no safe fix is left for the manager.
- `src/server/services/fixAllService.ts`: `previewFixAll` (read only, the plan in words) and
  `fixAllErrors` (plans again from fresh data, saves through `editService.applyChanges`, the same
  path and version check as one hand edit). Two Zod-checked actions in `src/features/roster/`.
- `src/components/roster/FixAllButton.tsx`: the plan in a dialog ("Fix all 6 errors?"), then
  "Apply 6 fixes"; the notification bell records it.
- Demo month: all 6 errors fixed with 7 hand edits, 0 new.
- Assistant fix found while checking it live: asked who is off on 20 Jan it named 2 of the 6 people
  not working. Each day in the fact sheet now starts with a complete NOT WORKING list, and the
  instructions say to copy it in full.
- Tests: 7 new unit tests (planner, service), 1 new browser test. 235 unit tests pass. The browser
  suite was not run here: it resets the shared demo data.

## Smaller default zoom (2026-12-19) ✅

At Dev's request: laptops and desktops (1024 px and wider) now draw the app at 85% instead of 90%
(`src/app/globals.css`), so more of each page fits without scrolling. Not lower, because below 85%
the smallest labels drop under about 10 px. Phones unchanged.

## Shorter Overview (2026-12-19) ✅

At Dev's request (too long): the Overview went from 2,001 px to 1,536 px at 1366 × 768 (2.6 screens
to 2.0). Errors are one flat list with the date in front of each (no day headings); each error's
buttons and "fix on this page" links share one row; the How to fix sentences are shorter (the links
beside the buttons already say the rest); the intro under "Conflicts and coverage gaps" is one
line; the four stat cards are tighter. Notes (folded) are still grouped by day.
