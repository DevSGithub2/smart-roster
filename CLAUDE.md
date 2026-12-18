# CLAUDE.md — Smart Roster Management System

Project instructions for Claude (and any AI coding assistant) working in this repository.
Read this whole file before writing or changing any code.

---

## 0. Source of truth — READ THE ASSESSMENT PDF FIRST

- The assignment brief is at **`docs/AI_Internship_Assessment.pdf`** (Datastraw Tech Internship
  Assessment, "Build a Smart Roster Management System"). The job description is at
  `docs/Job_Description.pdf`.
- **Before starting any step, re-read the PDF sections listed for that step** in §14.
- The PDF wins over this file if they ever disagree. If something in the PDF is unclear,
  make a reasonable assumption, write it in `docs/ASSUMPTIONS.md`, and make it configurable
  in the app (PDF §4).
- Do not drop, rename or "simplify away" any requirement in §2 below. Every item there must be
  implemented and visible in the deployed app or the README.
- Deadline: 4 days. Expected effort: 1.5–2 days of focused work. Build the core first; optional
  features only after every core item is done.

---

## Current state (18 Dec 2026, read this first)

**The build is finished.** Every requirement in §2 that can be built is done and live. What is left
is Dev's own work for submission.

- **Live:** https://smart-roster-five.vercel.app · **Repo:** github.com/DevSGithub2/smart-roster (public, `main`)
- **Demo month:** January 2027, after **Reset demo data**: 99.4% covered, 6 errors, 45 notes.
- **Checks:** 235 Vitest unit tests, 42 Playwright tests (44 steps with the demo reset before and
  after), typecheck, lint and Prettier clean, build OK, `npm audit --omit=dev` 0 vulnerabilities.
- **Optional extras built (§6):** backup suggestions, fair weekly offs, fair share of backup days
  (least-called backup first) with a "Fair share of work" card on the Overview, preferences, AI
  conflict explanations (Groq, "AI suggestion" button), CSV export, re-check after a change,
  notification bell, searchable dropdowns, **Fix all** (every fixable error in one click, plan shown
  first), a read-only roster assistant (**Ask**), and a Guide section with every rule exactly.
- **Left for Dev:** record the demo video from `docs/DEMO_SCRIPT.md` (P3); add the video and
  LinkedIn links to `README.md` and `docs/SUBMISSION_EMAIL.md` (P5); send the email (§9); practise
  explaining it (T1) with the Guide page and `docs/VIDEO_SCRIPT.md`.

**Standing rules from Dev:**

- Commits and pull requests carry **no** Claude or AI co-author line or credit. Git history was
  rewritten on 18 Dec 2026 to remove it; old commit IDs no longer exist.
- **Never delete a backup:** the local branch `backup/before-rewrite` (never push it) and the tags
  `v1.0-before-ai` and `v1.1-before-ai`.
- Give a time, token and scope estimate before starting any task.
- Browser tests reset the shared live demo: don't run them while a reviewer may be using it.

**Docs map:** `README.md` (reviewer entry point, 8 answers, security) · `docs/DEMO_SCRIPT.md` (the
video to record) · `docs/VIDEO_SCRIPT.md` (interview explanation notes) · `docs/APPROACH.md` ·
`docs/ASSUMPTIONS.md` · `docs/CODE_WALKTHROUGH.md` and `docs/CODE_MAP.md` (code tour) ·
`docs/PROGRESS.md` (step log) · `docs/SESSION_HISTORY.md` · `docs/SUBMISSION_EMAIL.md`.

---

## 1. Project context

Datastraw runs customer support and backend operations for D2C / e-commerce brands.
An operations manager must prepare a monthly roster for 30+ employees across brands, processes
(CS = Customer Support, ACC = Abandoned Cart Conversions, RET = Retention, NDR = Non-Delivery
Report management, plus brand-specific ones) and operational pods, each pod run by a pod lead.

Staffing pattern: ~80% of brands have **one dedicated employee** handling all that brand's
processes; the rest have **2–3 employees**, usually on different processes, sometimes sharing one.

Brands have different operating calendars: 365-day (incl. Sundays and public holidays), daily
with public holidays off, or Sundays and public holidays off — and processes within one brand
can differ.

**The objective is to solve the scheduling problem, not to build a calendar or digitise a
spreadsheet (PDF §1).** A tool with reliable scheduling and clear conflict detection beats a
pretty UI that produces invalid rosters (PDF §10). **Never silently generate an invalid roster.**

---

## 2. Requirements checklist (traceable to the PDF)

Tick each item only when it works in the deployed app.

### §2 What you'll build

- [x] R1 Central database of employees, brands, processes, pods, pod leads, resource allocations
- [x] R2 Working-day rules + minimum coverage per brand **and** per process
- [x] R3 Configure employee availability, weekly offs, planned leaves, comp-offs, public holidays
- [x] R4 Generate a monthly roster for the whole team
- [x] R5 Views: company, pod, brand, process, employee
- [x] R6 Identify conflicts and coverage gaps **before publishing**
- [x] R7 Manual changes with validation of their impact
- [x] R8 Handle availability / requirement changes without rebuilding the roster by hand
- [x] R9 Supports ≥30 employees and can grow (more employees, brands, rules)

### §3A Team, brand and process management

- [x] A1 ≥30 employees, multiple brands, pods and processes
- [x] A2 Different processes assigned to different employees; one or more employees per brand
- [x] A3 Pod leads oversee their teams
- [x] A4 Employees can be assigned to multiple brands or processes
- [x] A5 Add / edit / remove assignments from the UI — no code changes

### §3B Client-specific working rules (configurable)

- [x] B1 365-day operations (Sundays + public holidays included)
- [x] B2 Daily with public holidays off
- [x] B3 Sundays and public holidays off
- [x] B4 Different coverage requirements for different processes within the same brand
- [x] B5 Minimum staffing requirements on specific days (day-of-week / date overrides)
- [x] B6 Different weekly-off patterns for employees on the same brand
- [x] B7 Brand/process **operating calendar** is modelled separately from the **employee's
      working schedule**

### §3C Monthly roster generation

- [x] C1 Manager selects a month and generates/prepares the roster
- [x] C2 Logic considers: operating calendars, assignments, availability, weekly offs, public
      holidays, planned leaves, approved comp-offs, minimum staffing, multi-brand/multi-process
      employees, employee preferences
- [x] C3 Roster shows who works, who is off, and whether each brand-process is adequately
      covered on each required working day
- [x] C4 No assumption that all employees share a schedule or all brands share operating days
- [x] C5 If requirements can't all be met → identify the conflict and **explain what needs
      attention**

### §3D Conflict detection and validation

- [x] D1 Coverage required but no assigned employee available
- [x] D2 Employee assigned to overlapping responsibilities / incompatible shifts (over capacity)
- [x] D3 Weekly off or leave conflicting with required coverage
- [x] D4 Insufficient staffing for a process on a day
- [x] D5 A change to one employee's schedule creating gaps across multiple brands
- [x] D6 Configured rules or employee preferences being violated
- [x] D7 Mandatory constraints vs preferences distinguished (severity error vs warning);
      required client coverage beats a preferred weekly off
- [x] D8 Unresolvable conflicts are clearly flagged for the manager

### §3E Views and editing

- [x] E1 Company-wide monthly roster across all pods
- [x] E2 Pod-wise: employees and schedules under each pod lead
- [x] E3 Brand-wise: assigned employees, processes, daily coverage
- [x] E4 Process-wise: staffing and schedules per process
- [x] E5 Employee-wise: working days, weekly offs, holidays, approved leaves
- [x] E6 Easy to see who works on a given day and whether each brand's needs are met
- [x] E7 Manager can edit assignments and schedules; system validates the edit

### §3F Handling changes (demo at least one)

- [x] F1 Single-resource brand: employee unavailable on a required day → gap flagged +
      possible resolution suggested
- [x] F2 One of three employees on a brand unavailable → system evaluates whether the remaining
      two still meet coverage
- [x] F3 Changes re-validate the existing roster (no full manual rebuild)

### §4 Sample data and assumptions

- [x] S1 ≥30 employees across brands, processes, pods (fictional names)
- [x] S2 Single-resource brands and multi-employee brands, including separate-process and
      shared-process cases
- [x] S3 Assumptions documented in `docs/ASSUMPTIONS.md` and configurable in the app
- [x] S4 New brands, processes, employees and rules addable without major code changes

### §5 Technology

- [ ] T1 Be able to explain how the system works and why this approach (see §2 working style)

### §6 Optional (only after all core items) — priority order

1. ✅ Backup resource recommendations (also serves F1)
2. ✅ Fair distribution of weekly offs
3. ✅ Preference-based scheduling
4. ✅ AI-assisted explanations of conflicts (built with Groq, see §4)
5. ✅ Export roster to CSV
6. ✅ Re-check after an approved leave / availability change (the saved roster is re-checked; it is
   not silently regenerated)
   (Skip: approval workflows, notifications, plan comparison — unless time remains.)

### §7 Deployment and submission

- [x] P1 Publicly accessible deployed app with realistic sample data (no login needed to test,
      or provide demo credentials in README)
- [x] P2 GitHub repo: source, README, setup instructions, `.env.example`
- [ ] P3 3–5 min demo video: roster generation, different brand schedules, conflict detection,
      handling a change
- [x] P4 Approach note (`docs/APPROACH.md`): solution, architecture, key decisions
- [ ] P5 LinkedIn profile link works

### §8 README "Tell us how you think" — answer all 8

1. How employees, brands, processes, pods and relationships are modelled
2. How the roster is generated and checked against constraints
3. Single-resource vs multi-employee brands
4. Sole employee of a brand unavailable on a required day
5. Conflicting requirements / insufficient staffing
6. What is automated vs left to humans, and why
7. What changes if team and brand count double
8. What to improve first with one more week

### §9 Submission email (Dev sends this, not the code)

To: ozair.shaikh@datastraw.in, aryan.jaiswal@datastraw.in · CC: talent@datastraw.in
Subject: `Smart Roster Management System Assignment - Dev Sagar`
Body: app URL, GitHub repo, LinkedIn link, 2–3 sentence approach note.

---

## 3. Working style (important)

The developer (Dev) is learning full-stack development and must **explain every part** in the
demo video and interview.

- Before each step, re-read the PDF sections for it, then give a short plain-English
  explanation of what will be built and why.
- Build in small, reviewable steps. One layer or feature at a time.
- When there is a real design choice, present 2–3 options with trade-offs; let Dev choose.
- After each step: list which checklist IDs (§2) are now done, and summarise in 3–5 bullets
  what was built and how it connects.
- Prefer simple, readable code. Comment the _why_, not the _what_.
- Exception Dev asked for (17 Dec 2026): every file has a `[LAYER]` / What / Why header and
  block-by-block explanatory comments, so Dev can learn the code and explain it in the demo and
  interview. Keep them, and update a comment whenever the code it describes changes. New files
  get the same header and comments.
- Never add features outside §2 without asking.

---

## 4. Tech stack (fixed — matches Datastraw's own stack from the JD)

| Layer           | Choice                                                                                                                                                 |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Framework       | **Next.js (App Router) + TypeScript (strict)**                                                                                                         |
| UI              | **Tailwind CSS + shadcn/ui** + lucide-react icons                                                                                                      |
| Database        | **Supabase (PostgreSQL)**, SQL migrations in `supabase/migrations`                                                                                     |
| DB access       | `@supabase/supabase-js`, server-side only                                                                                                              |
| Validation      | **Zod** for every API input and form                                                                                                                   |
| Scheduling      | **Plain TypeScript pure functions** — deterministic, no LLM, no scheduling library                                                                     |
| AI (optional)   | **Groq API** (free tier; Dev's choice, 18 Dec 2026, instead of the Claude API to avoid cost) — only to _explain_ conflicts, never to decide the roster |
| Tests           | **Vitest** for the scheduler and validator; **Playwright** browser tests in `e2e/`                                                                     |
| Hosting         | **Vercel** (app) + Supabase cloud (DB)                                                                                                                 |
| Package manager | pnpm (npm is acceptable if pnpm isn't installed — keep one lockfile)                                                                                   |
| Runtime         | Node.js 20+ ; latest stable Next.js App Router                                                                                                         |

No other frameworks, ORMs, state libraries or UI kits without asking.

---

## 5. Architecture

```
Browser (Next.js pages: Server Components + small Client Components)
        │
        ▼
Server Actions / Route handlers   ← Zod-validated inputs only
        │
        ▼
Service layer  (src/server/services)  ← loads month data, calls engine, saves results
        │
        ├──► Scheduling engine  (src/lib/scheduler)  ← PURE functions, no I/O
        │       calendar.ts · generate.ts · validate.ts · suggestBackup.ts
        │
        └──► Data layer  (src/server/db)  ← every Supabase query lives here
                 │
                 ▼
             Supabase Postgres
```

Key design decisions (keep intact; they are README answers):

1. **Operating calendar ≠ employee schedule (B7).** Brand-processes define when coverage is
   needed; employees define when they can work. The engine matches them.
2. **Engine is pure:** `generateRoster(input, month) → { entries, coverage, conflicts }` and
   `validateRoster(input, entries) → conflicts`. No DB/network/UI code in `src/lib/scheduler`.
3. **Hard constraints vs soft preferences (D7).**
   - Hard: required coverage + min staff, approved leave and comp-off, holidays per calendar
     rule, weekly-off entitlement, the limit on days worked in a row, employee daily capacity.
   - Soft: preferred weekly-off day, fair off distribution, preferred backup.
   - Hard always wins; every broken soft rule is recorded as a `warning`.
4. **Human in control.** Engine generates, validates, suggests. Manager edits and publishes.
5. **Deterministic.** Same input → same roster (sort by id before iterating).
6. **Validation is separate from generation**, so manual edits and changes are re-validated
   with the same function (E7, F3).

---

## 6. Folder structure

```
docs/
  AI_Internship_Assessment.pdf  Job_Description.pdf
  ASSUMPTIONS.md  APPROACH.md
e2e/                           # Playwright browser tests: manager flow, views, page widths
src/
  app/
    (dashboard)/
      page.tsx                 # overview: month picker, generate/validate/publish, summary
      roster/                  # company | pods/[id] | brands/[id] | processes/[id] | employees/[id]
      employees/ brands/ processes/ pods/ rules/ leaves/ holidays/   # CRUD pages
  components/
    ui/                        # shadcn (generated)
    roster/                    # RosterGrid, DayCell, CoverageRow, ConflictPanel, Legend
    forms/                     # entity forms
    layout/                    # Sidebar, Header, PageShell
  features/<domain>/           # schema.ts (Zod), actions.ts, queries.ts
  lib/
    scheduler/                 # types.ts calendar.ts generate.ts validate.ts suggestBackup.ts
      __tests__/
    ai/explainConflict.ts      # builds the AI prompt (pure); the Groq call is in server/ai/
  server/
    db/                        # supabase server client + typed queries
    services/                  # rosterService.ts etc.
supabase/
  migrations/
  seed.sql
```

Pages stay thin; no business logic in components; one responsibility per file; aim < ~200 lines.

---

## 7. Data model (Postgres)

- `pods` (id, name, lead_employee_id)
- `employees` (id, name, email, pod_id, role: agent | pod_lead | floater,
  weekly_off_pattern jsonb e.g. `{"count":1,"preferred":["SUN"]}`, max_brand_processes_per_day,
  active)
- `brands` (id, name, pod_id, active)
- `processes` (id, code, name) — CS, ACC, RET, NDR (+ custom)
- `brand_processes` (id, brand_id, process_id, calendar_rule, min_staff, shift,
  day_rules jsonb e.g. `{"SAT":{"min_staff":2}}`, active)
  - calendar_rule: `ALL_DAYS` | `HOLIDAYS_OFF` | `SUNDAYS_AND_HOLIDAYS_OFF` | `CUSTOM`
  - shift: default `DAY` (10:00–19:00); used to detect incompatible shifts (D2)
- `assignments` (id, employee_id, brand_process_id, kind: primary | backup)
- `holidays` (id, date, name)
- `leaves` (id, employee_id, start_date, end_date, type: planned | sick | comp_off,
  status: pending | approved | rejected)
- `comp_offs` (id, employee_id, earned_on, reason, used_on nullable) ← earned by working a
  holiday/weekly off; using one creates an approved comp_off leave
- `availability` (id, employee_id, date, available bool, note) ← ad-hoc unavailability
- `rosters` (id, month, status: draft | published, version, generated_at, published_at)
  ← `version` goes up on every change; an edit made from a page with an older version is refused
  (added 18 Dec 2026)
- `roster_entries` (id, roster_id, employee_id, date,
  status: WORK | WEEKLY_OFF | LEAVE | COMP_OFF | HOLIDAY | UNAVAILABLE,
  brand_process_ids uuid[], is_manual_override)
- `conflicts` (id, roster_id, date, brand_process_id, employee_id nullable, type,
  severity: error | warning, message, suggestion jsonb)
- `activity_log` (id, created_at, kind, tone, title, detail, month nullable, read_at nullable)
  ← notification bell history (added at Dev's request, 18 Dec 2026; ASSUMPTIONS W8)
- `company_settings` (id boolean, max_consecutive_work_days) ← exactly one row; the most days anyone may
  work in a row (default 6, 2–14), editable on the Coverage rules page (added 18 Dec 2026; ASSUMPTIONS
  E9, D5)

Foreign keys with sensible `ON DELETE`, unique constraints (e.g. one entry per employee per day
per roster), indexes on `roster_entries(roster_id,date)`, `roster_entries(employee_id,date)`,
`assignments(brand_process_id)`.

---

## 8. Scheduling algorithm

1. **Load** month input in a few batched queries.
2. **Operating days:** for each brand-process, compute which dates need coverage from
   calendar_rule + holidays + day_rules → `required[date][bp] = min_staff`.
3. **Unavailability:** mark leave, approved comp-off, ad-hoc unavailability per employee/date.
4. **Weekly offs:** for each employee and week, choose off day(s):
   prefer their preferred day **unless** they are the only available coverage for any
   required brand-process that day; otherwise pick the day with the lowest coverage demand
   for their brands; spread offs so co-workers on the same brand don't share the same off day
   (B6). Record a `warning` when a preference is overridden.
5. **Assign work:** for each date → each required brand-process (sorted): take available
   primary assignees up to capacity; if short, try backups (same pod → floaters → anyone
   assigned to the same process), respecting each employee's daily capacity and shift.
6. **Validate** (same function used after edits): emit conflicts D1–D6 with date, brand,
   process, employee, severity, human-readable message, and suggestion (candidate backups).
7. **Persist** roster as `draft`. Manager reviews, edits, re-validates, then publishes.
   Publishing with open `error` conflicts requires explicit confirmation.

Conflict types: `NO_COVERAGE`, `UNDER_MIN_STAFF`, `OVER_CAPACITY`, `SHIFT_CLASH`,
`OFF_OR_LEAVE_ON_REQUIRED_DAY`, `PREFERENCE_VIOLATED`, `MULTI_BRAND_GAP`, `WEEKLY_OFF_MISSING`,
`TOO_MANY_CONSECUTIVE_DAYS`.

Required Vitest cases: single-resource brand with Sunday coverage (F1); 3-person brand, one on
leave (F2); each calendar rule (B1–B3); min-staff on a specific day (B5); preference overridden
by hard rule (D7); over-capacity detection (D2); determinism.

---

## 9. Code quality

- TypeScript `strict: true`; no `any`; explicit return types on exported functions.
- Types from Zod schemas (`z.infer`) and `lib/scheduler/types.ts`.
- ESLint + Prettier clean before finishing a step.
- Meaningful names; no dead or commented-out code; no duplicated blocks.
- Explicit error handling; friendly UI messages, technical detail in server logs.

## 10. Security

- Secrets only in env vars. Commit `.env.example`; never commit `.env*.local`.
- `SUPABASE_SERVICE_ROLE_KEY` and `GROQ_API_KEY` are server-only — never imported in client
  components, never prefixed `NEXT_PUBLIC_`.
- Row Level Security enabled on every table; data accessed from the server.
- Zod validation on the server for every input, even if the form validates.
- supabase-js parameterised queries only; never build SQL from strings.
- AI endpoint: input size cap, simple rate limit, send only the conflict context (no secrets). The
  server works out the conflict itself from the database (the browser sends only its key), so no
  user text reaches the prompt. Answers are cached per conflict so repeat clicks cost nothing.
- Roster assistant (the **Ask** chat, added at Dev's request 19 Dec 2026): the one place visitor text
  reaches the AI. The question is Zod-checked and capped (500 characters, 6 earlier turns), sent
  only as a user message after the instructions and the server-built fact sheet, and limited to 6
  questions a visitor and 12 for the site a minute. Read only: it can never change the roster.
- No `dangerouslySetInnerHTML`.
- Public demo: either no auth with a "Reset demo data" action, or a demo account documented in
  the README — keep the app testable without setup (P1).

## 11. Performance and scalability

- Generate once, store, read from DB afterwards.
- Batch reads per month; never query per day/per cell.
- Engine complexity ~ O(days × brand-processes × assignees); must handle 2× team and brands.
- Server Components for data-heavy views; horizontal-scroll grid with sticky headers.
- Everything configurable from the UI (S4, A5).

---

## 12. UI / design — professional and modern

- SaaS dashboard: left sidebar (Overview, Roster views, Guide, Employees, Brands, Processes, Pods,
  Rules, Leaves & Comp-offs, Holidays), top header with month picker and
  **Generate · Validate · Publish** actions. Every Manage table has a search box and filters.
- Understandable to anyone (Dev's request, 18 Dec 2026): the **Guide** page explains the idea, a
  tour of the demo month, how the engine decides and every word and symbol. Keep it current when a
  feature changes.
- Neutral base (zinc/slate) + one accent colour; consistent Tailwind spacing; rounded-xl cards,
  subtle borders, light shadows; dark mode via shadcn theme. Font: Inter or Geist.
- Status colours (always with a label/icon too): WORK green · WEEKLY_OFF gray · LEAVE amber ·
  COMP_OFF purple · HOLIDAY blue · error red · warning shown as a grey "Note" (Dev's choice,
  18 Dec 2026: the roster is still valid, so it must not look like an alarm).
- Roster grid: sticky employee column + date header, compact cells, today highlighted,
  Sundays/holidays shaded, a **coverage row per brand-process** showing ✓ / ⚠ / ✕ per day,
  tooltips with details, click a cell to edit (then auto re-validate).
- Overview: stat cards (employees, brands, coverage %, open errors/warnings) + conflict list.
- Conflict panel: errors as one flat list with the date in front (notes grouped by day), severity badges, and for every error a **How to fix**
  line with links to the exact page where it is fixed; one-click fixes ("Apply suggestion" for a
  gap, "Give day off" for too many days in a row), a **Fix all** button above the list (plans the
  engine's top fix for each error, re-checking after each, shows the plan, saves only on confirm), and an **"AI suggestion"** button inside the How
  to fix box (Groq explains the problem and recommends among the engine's fixes; labelled as AI,
  never applied by itself). No error is a dead end.
- Loading skeletons, empty states and error states everywhere. Responsive. Accessible
  (semantic HTML, keyboard nav, focus rings, aria labels, AA contrast).

---

## 13. Sample data (seed)

- 4 processes (CS, ACC, RET, NDR), 4 pods each with a pod lead.
- **20 brands: 16 single-employee (80%) + 4 multi-employee**:
  - Brand A: 3 employees, separate processes (CS / ACC / NDR)
  - Brand B: 3 employees, two share CS + one NDR
  - Brand C: 2 employees, CS + ACC with **different calendars** (CS ALL_DAYS, ACC SUNDAYS_AND_HOLIDAYS_OFF)
  - Brand D: 2 employees both on CS, min_staff 2 on Saturdays
- **32 employees**: 16 single-brand + 10 multi-brand + 4 pod leads + 2 floaters; some employees
  cover 2 small brands (A4).
- Calendar mix: ~6 ALL_DAYS, ~8 HOLIDAYS_OFF, ~6 SUNDAYS_AND_HOLIDAYS_OFF.
- 3–4 public holidays in the demo month; a few approved leaves and comp-offs; preferred offs that
  clash; **at least one leave on a single-resource 365-day brand** (F1 demo) and **one leave in
  Brand A** (F2 demo).
- Fictional names only. Document everything in `docs/ASSUMPTIONS.md`.

---

## 14. Step-by-step build plan

Each step: re-read the listed PDF sections → explain → build → test → report checklist IDs done.

**Step 0 — Read & plan** (PDF: all)
Read the full PDF. Copy both PDFs to `docs/`. Create `docs/ASSUMPTIONS.md` with initial
assumptions (shift = single day shift, 1 weekly off per week default, comp-off rules, etc.).
Done when: assumptions file exists and Dev agrees with them.

**Step 1 — Scaffold & deploy** (PDF §5, §7)
Next.js + TS strict + Tailwind + shadcn + ESLint/Prettier + Vitest; layout with sidebar and
header; `.env.example`; push to GitHub; deploy to Vercel.
Done when: empty dashboard is live on a public URL.

**Step 2 — Database schema** (PDF §2, §3A, §3B)
Supabase project, migrations for all tables in §7, RLS, indexes, typed server client.
Done when: migrations apply cleanly. → R1, B7 (model)

**Step 3 — Seed data** (PDF §3A sample-data bullets, §4)
Seed per §13; script to reset demo data.
Done when: counts verified (≥30 employees, 80/20 brand split, shared & separate processes). → A1–A4, S1, S2

**Step 4 — Scheduling engine: calendar + availability** (PDF §3B, §3C)
`types.ts`, `calendar.ts` (required days per brand-process incl. holidays and day rules),
availability from leaves/comp-offs/ad-hoc. Tests for B1–B3, B5.
Done when: tests pass. → B1–B5

**Step 5 — Engine: generation** (PDF §3C)
Weekly offs (preference, fairness, coverage-aware), work assignment, backups, capacity.
Tests for F1, F2 scenarios and determinism. → C2, C4, B6

**Step 6 — Engine: validation & suggestions** (PDF §3D, §3F)
`validate.ts` (all conflict types), `suggestBackup.ts`. Tests for D1–D7. → C5, D1–D8

**Step 7 — Services & generate flow** (PDF §3C)
Load month → engine → save draft roster + conflicts; Generate / Validate / Publish actions;
Overview page with stats and conflict list. → R4, R6, C1, C3

**Step 8 — Roster views** (PDF §3E)
Company, pod, brand (with daily coverage row), process, employee views using a shared
`RosterGrid`. → R5, E1–E6

**Step 9 — Management (CRUD) pages** (PDF §2, §3A, §3B)
Employees, brands, processes, pods, brand-process rules, assignments, holidays, leaves,
comp-offs, availability — all with Zod validation. → R2, R3, A5, S4

**Step 10 — Editing & change handling** (PDF §3E, §3F)
Edit a roster cell / assignment → re-validate → show impact (new/resolved conflicts).
Add leave after generation → affected days re-validated → suggestions → "Apply suggestion".
Demo F1 and F2 with seed data. → R7, R8, E7, F1–F3, D5

**Step 11 — Optional features** (PDF §6), in §2 priority order, only if Steps 0–10 are done.

**Step 12 — Polish & QA** (PDF §10)
UI consistency, loading/empty/error states, responsive check, accessibility pass, run
typecheck + lint + tests, walk through every §2 checklist item on the deployed app.

**Step 13 — Docs & submission** (PDF §7, §8, §9)
README (overview, live URL, features, screenshots, setup, env vars, architecture diagram,
**answers to all 8 questions**), `docs/APPROACH.md`, `docs/ASSUMPTIONS.md` final, demo video
script (generation → different brand schedules → conflicts → leave change → resolution),
draft submission email per §2/§9.

---

## 15. Definition of done (every step)

- `pnpm typecheck && pnpm lint && pnpm test` pass.
- No secrets in code; new env vars added to `.env.example`.
- Works with seed data; loading, empty and error states handled.
- Checklist IDs (§2) completed in this step are reported.
- Dev got a short explanation of what was built and why.
- Changes committed with a clear message (e.g. `feat(scheduler): add weekly-off assignment`)
  and pushed, so the Vercel deployment always has a working version.

---

## 16. Progress log

Keep `docs/PROGRESS.md` updated after every step: step number, date, what was built,
checklist IDs completed, open issues, next step. Any AI session (in chat or Claude Code)
must read it first to continue exactly where the last one stopped.

---

## 17. Starting a session

1. Read this file, `docs/PROGRESS.md`, and the PDF sections for the next step.
2. State which step you are on and what you will build.
3. Build → test → explain → update `docs/PROGRESS.md` → commit.

First session prompt:

> Follow CLAUDE.md. Start Step 0: read the full assessment PDF, then write
> docs/ASSUMPTIONS.md and docs/PROGRESS.md, and explain the assumptions to me before writing
> any code.
