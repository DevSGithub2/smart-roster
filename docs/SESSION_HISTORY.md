# Session history: how the Smart Roster was built

The story of the build chat between Dev and Claude (Claude Code in VS Code), from the first message
to the latest. It records what was asked, what was decided and why, what went wrong and how it was
fixed, and how things were checked. Read it to pick up the context before continuing the project or
preparing for the interview.

How it fits with the other docs:

| File                                      | What it holds                                                      |
| ----------------------------------------- | ------------------------------------------------------------------ |
| `CLAUDE.md`                               | The instructions and the requirements checklist (§2)               |
| `docs/PROGRESS.md`                        | The technical log, step by step: files built, tests, checks        |
| `docs/ASSUMPTIONS.md`                     | Every scheduling rule and where it's configured                    |
| `README.md`, `docs/APPROACH.md`           | The submission: features, architecture, the 8 answers              |
| `docs/DEMO_SCRIPT.md`                     | The verified, scene-by-scene script for the demo video             |
| **`docs/SESSION_HISTORY.md`** (this file) | The conversation: requests, decisions, Q&A, bugs, methods, lessons |

Times are India time (IST). One continuous chat ran from **16 Dec 2026, 20:40** to
**17 Dec 2026, about 09:35**.

---

## 1. Where things stand (17 Dec 2026, 09:35)

- **Live app:** https://smart-roster-five.vercel.app (no login; Overview → **Reset demo data**
  restores the demo). Always share this `-five` URL: the `smart-roster-dev-s7` alias sits behind
  Vercel Deployment Protection.
- **Code:** https://github.com/DevSGithub2/smart-roster (public, branch `main`, 31 commits; latest
  `d1ae789`). Every push to `main` redeploys on Vercel (project `dev-s7/smart-roster`).
- **Database:** Supabase project `smart-roster` (Mumbai, free plan). Vercel functions run in Mumbai
  (`bom1`) too.
- **Build:** every step in CLAUDE.md (0–13) is done. All 51 build items in the CLAUDE.md §2
  checklist work on the live site.
- **Tests:** 104 unit tests (Vitest) and 27 browser tests (Playwright, 29 with setup and
  teardown). Typecheck, lint and format are clean.
- **Demo numbers** (January 2027 after Generate): 99.4% coverage, 941 of 946 required days fully
  staffed, 5 errors (all planned), 20 warnings.
- **Left for Dev:** record the video (P3), add the LinkedIn link (P5), send the email, rehearse
  explaining the system (T1).
- **Waiting on Dev's decision:** add the optional **Explain with AI** button (Dev wants to record
  it in CLAUDE.md first); keep the stress test (section 6) as a permanent test in the repo.

---

## 2. Timeline

| When (IST)    | Dev asked                                                                                          | What happened                                                                                                                                                                                                   |
| ------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 16 Dec 20:40  | "Read the Claude.md file and start building"                                                       | **Step 0.** Read the 7-page PDF, copied both PDFs into `docs/`, wrote `ASSUMPTIONS.md` and `PROGRESS.md`. Stopped to ask about 4 decisions (D1–D4) and a seed-number mismatch in CLAUDE.md §13.                 |
| 20:50         | "We created the plan accordingly? Then start"                                                      | Confirmed the plan matches the PDF. Dev didn't pick D1–D4, so the recommended options were used (section 3). **Step 1** scaffold built locally. Asked before creating a public repo.                            |
| 21:02         | "Yes, create the repo and push it"                                                                 | Public repo created. The Datastraw PDFs were kept out of it (first commit rewritten before pushing).                                                                                                            |
| 21:12         | "I ran vercel login… try to move further"                                                          | Vercel CLI logged in through Chrome, project created and linked to GitHub, deployed. Step 1 done. Dev asked to keep visibility on every action.                                                                 |
| 21:15         | "How to check what you have built"                                                                 | Four ways: the live app, `PROGRESS.md`, GitHub commits, and running `npm run dev` / tests locally, plus a map of the code.                                                                                      |
| 21:17         | "Keep moving further"                                                                              | **Step 2** schema written (14 tables, RLS, indexes), tested on a local Postgres copy (PGlite).                                                                                                                  |
| 21:20 – 21:24 | "Yes, create the supabase project" → "done, I'm logged in"                                         | Supabase login needs a typed code, so Dev ran `npx supabase login` in the terminal. Then the project was created, the migration applied, types generated, and keys put in `.env.local` and Vercel. Step 2 done. |
| 21:39         | "Yes, the split is fine, start step 3"                                                             | **Step 3** seed: 32 employees, 20 brands, demo scenarios, `reset_demo_data()` SQL function, `npm run db:seed`.                                                                                                  |
| 21:52         | "Start step 4"                                                                                     | **Step 4** engine, part 1: operating calendar and absences (pure functions, 20 tests).                                                                                                                          |
| 22:00         | "Start step 5"                                                                                     | **Step 5** generator: weekly offs by cost, work assignment, backups, coverage. Seed fix (Kora ACC got a backup).                                                                                                |
| 22:22         | "Start step 6"                                                                                     | **Step 6** validator, conflict messages and backup suggestions. Demo: exactly 5 planned errors, 20 warnings.                                                                                                    |
| 17 Dec 00:10  | "Start step 7"                                                                                     | **Step 7** began: saving rosters, Generate / Validate / Publish, the Overview page.                                                                                                                             |
| 05:56 – 05:57 | "How much more time?" → "just a number" → "really?" → "without gaps?"                              | Estimates: about 16 h at the review-every-action pace, about 8 h reviewing once per step, about 5 h without stopping. Most of the time was waiting for approvals.                                               |
| 05:57         | "Continue without stopping, review once per step"                                                  | New pace (saved as a preference). Step 7 finished and deployed: live Generate gave 99.4%.                                                                                                                       |
| 06:19         | "How much time, are you sticking to CLAUDE.md, % done?"                                            | About 4 h left. Yes, following CLAUDE.md (only allowed or agreed differences). About 55% done.                                                                                                                  |
| 06:20         | "Do everything necessary"                                                                          | **Steps 8–13** in one run: roster views, management pages, cell editing and Apply suggestion, CSV, Mumbai region, README with the 8 answers, approach note, demo script, email draft.                           |
| 06:49 – 06:50 | "Is the project done, front end and back end connected?" → "run the browser test"                  | Yes, connected; nobody had clicked through it in a real browser yet. A scripted 19-step browser run found 4 UI bugs, all fixed and redeployed (section 5). 19/19 pass with 0 console errors.                    |
| 07:12         | "Add the browser test to the repo"                                                                 | Playwright added (`e2e/`, 27 tests). Passes locally and against the live site. CLAUDE.md §4 updated.                                                                                                            |
| 07:37         | "Help me record the demo video"                                                                    | The whole demo was walked on the live site and `DEMO_SCRIPT.md` rewritten scene by scene with the real on-screen text, plus recording steps (macOS `⌘⇧5`, guest window, reset before and after).                |
| 07:46 – 07:48 | "Is my project completed?" · "Should I add the GitHub repo in Supabase?"                           | Build complete; submission needs Dev's 4 items. Supabase GitHub integration: **no** (section 7).                                                                                                                |
| 07:56 – 08:00 | "Is it complete per the PDF, front and back? All logic done?" · "What is AI-assisted explanation?" | Re-read the PDF section by section: yes. Explained the optional AI feature with an example (section 7).                                                                                                         |
| 08:11         | "Apart from Explain with AI, is everything done? Rock-solid deterministic?"                        | Stress-tested the engine with 1,500 random months. Found and fixed 3 rare edge cases (section 5, commit `d1ae789`).                                                                                             |
| 09:34         | "Document our whole chat"                                                                          | This file.                                                                                                                                                                                                      |

---

## 3. Decisions and why

| Decision                           | Options considered                                                         | Chosen                                                                                                                                                                       | Why                                                                                                                 |
| ---------------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| D1: who fills a gap automatically  | Only listed backups · anyone who could · nobody                            | **Only listed backups**; floaters, pod leads and others are only suggested                                                                                                   | Never puts someone on work they weren't set up for; the manager stays in control                                    |
| D2: holiday work                   | Auto-create a comp-off · reminder only                                     | **Auto-create**, credited when the roster is published (W5)                                                                                                                  | Nothing forgotten; drafts don't create comp-offs                                                                    |
| D3: sole person on a 365-day brand | Weekly off stays hard, a backup covers · works 7 days and earns a comp-off | **Weekly off stays hard**                                                                                                                                                    | Labour rule first; the gap is flagged with suggestions (Inkwell Books shows this in the demo)                       |
| D4: partial weeks at month edges   | Off if 4+ days in the month · always · never                               | **4+ days**                                                                                                                                                                  | A 1–3 day stub week shouldn't cost a whole day off                                                                  |
| Assessment PDFs                    | Commit · keep local                                                        | **Local only**, git-ignored                                                                                                                                                  | Third-party hiring documents; other candidates could read them in a public repo                                     |
| Package manager                    | pnpm · npm                                                                 | **npm**                                                                                                                                                                      | pnpm wasn't installed (Node 26 has no corepack); CLAUDE.md allows npm                                               |
| Supabase setup                     | Dev creates it on the website · CLI from here                              | **CLI**, after Dev ran `npx supabase login` once                                                                                                                             | The login needs a typed verification code, which only Dev can enter                                                 |
| Schema details                     | CLAUDE.md §7 as written · small safety changes                             | Typed `weekly_off_count` + `preferred_off_days`, a `coverage_overrides` table, `custom_days` / `custom_holidays_off`, `published_with_errors`                                | The database rejects bad values; date overrides and custom calendars needed somewhere to live                       |
| Seed split                         | CLAUDE.md §13 numbers didn't add up                                        | **32 people:** 4 pod leads, 4 floaters, 14 agents on single-employee brands (2 of them cover two brands), 10 agents on multi-employee brands. Dev approved.                  | Keeps ≥30 people and the 80/20 brand split                                                                          |
| Pace of work                       | Check in before every action · review once per step                        | **Review once per step** (from 17 Dec 05:57)                                                                                                                                 | Waiting for approvals had tripled the remaining time                                                                |
| Optional features (§6)             | Build all · build some                                                     | CSV export built; backup suggestions, fair weekly offs and preferred offs are part of the engine; AI explanations not built; automatic regeneration left to the manager (W7) | AI needs an API key; regenerating should stay a deliberate click (human in control)                                 |
| Server region                      | US (`iad1`, default) · Mumbai (`bom1`)                                     | **Mumbai**                                                                                                                                                                   | Next to the database: pages went from about 2.5 s to about 1 s                                                      |
| Browser tests                      | Keep the script outside the repo · add Playwright                          | **Playwright in `e2e/`** (Dev approved)                                                                                                                                      | Lets anyone re-check the whole manager flow; CLAUDE.md §4 updated                                                   |
| Supabase GitHub integration        | Link it · leave it                                                         | **Leave it**                                                                                                                                                                 | Not needed (migrations are applied with `npm run db:push`), not in the brief, and risky right before submission     |
| Explain with AI                    | Build now · later · never                                                  | **Later**, when Dev says go; record it in CLAUDE.md first                                                                                                                    | Dev first wanted proof the core logic is solid                                                                      |
| Engine edge cases (17 Dec)         | Coverage vs weekly off; leave vs a manager's edit                          | Weekly-off entitlement wins over calling someone in on a holiday; approved leave wins over an older manual edit                                                              | Matches the existing hard rules (E2, approved leave always wins) and keeps the generator and validator in agreement |

---

## 4. How the system works, in one page

- **Two calendars, kept apart (B7):** each brand-process says when cover is needed (calendar rule,
  holidays, minimum staff, weekday and date overrides). Each employee says when they can work
  (weekly offs, leave, comp-offs, unavailable days). The engine matches the two.
- **The engine is pure and deterministic** (`src/lib/scheduler`): no database, no network, no AI,
  no randomness. Everything is sorted by id, so the same input always gives the same roster.
- **Generation phases** (`generate.ts`):
  1. Keep the manager's hand-edited cells (unless the person is now on approved leave).
  2. Mark approved leave, comp-offs and unavailable days.
  3. Days with nothing to cover become a holiday or that week's weekly off.
  4. Remaining weekly offs: each candidate day gets a cost. A gap nobody can fill costs 100,000,
     a non-preferred day 500, needing a backup 100, each other person already off 1. The cheapest
     day wins, so client coverage beats a preferred day and co-workers are staggered.
  5. Work: primaries cover their own brand-processes (within daily capacity and one shift), then
     listed backups fill any shortfall. Gaps stay gaps.
- **One validator for everything** (`validate.ts`): the same `validateRoster` checks a fresh
  roster, every manual edit, Apply suggestion, and the live re-check on every page load. Hard
  rules are **errors**, preferences are **warnings**, and each comes with a plain-English
  message and ranked people who could cover.
- **Conflict types:** NO_COVERAGE, UNDER_MIN_STAFF, OFF_OR_LEAVE_ON_REQUIRED_DAY, MULTI_BRAND_GAP,
  OVER_CAPACITY, SHIFT_CLASH, WEEKLY_OFF_MISSING (errors); PREFERENCE_VIOLATED (warning).
- **Human in control:** the engine generates, checks and suggests. The manager edits, assigns and
  publishes; publishing with open errors needs "Publish anyway".
- **One honest limit:** weekly-off days are chosen greedily, one week and one person at a time.
  Every weekly off is always given and gaps are avoided where possible, but it isn't a full
  optimiser, so in a rare crowded week a cleverer arrangement might leave one gap fewer. The
  roster is never silently wrong: any gap is flagged.

---

## 5. Problems found and fixed

| When          | Symptom                                                                                                                 | Cause                                                                      | Fix                                                                                                                | Commit    |
| ------------- | ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | --------- |
| Step 1        | The PDFs were in the first local commit                                                                                 | Copied into `docs/` in Step 0                                              | Git-ignored and the commit rewritten before the first push                                                         | `3674bcd` |
| Step 2        | Live test: "Invalid API key"                                                                                            | `supabase projects api-keys` shows masked keys                             | Fetched with `--reveal` and re-tested (keys live outside git)                                                      | —         |
| Step 3        | A Vite warning on every test run                                                                                        | Vitest config in an old module format                                      | Moved to `vitest.config.mts`                                                                                       | `9c74bd4` |
| Step 5        | 4 unplanned gaps in the demo                                                                                            | Kora ACC ran 7 days with one person and no backup                          | Arjun added as backup; live database re-seeded                                                                     | `d88b742` |
| Step 12       | Pages took about 2.5 s                                                                                                  | Vercel functions in the US, database in Mumbai                             | Functions pinned to `bom1` in `vercel.json`                                                                        | `693b939` |
| Browser QA    | A rejected save wiped the form                                                                                          | React 19 resets a `<form action>` after submitting                         | Forms submit through `onSubmit` + `startTransition`                                                                | `60982bc` |
| Browser QA    | The header was 39 px too wide on phones                                                                                 | Desktop spacing and a long month label                                     | Tighter mobile spacing, "Jan 2027" label                                                                           | `60982bc` |
| Browser QA    | `/rules` and `/leaves` scrolled sideways on phones                                                                      | Visually hidden "Actions" headers escaped their scroll box                 | Table scroll boxes made `relative`                                                                                 | `60982bc` |
| Browser QA    | Grid showed "pod Lead"; roles and leave types worded 4 ways                                                             | CSS `capitalize` across name and role; 4 separate helpers                  | One `humanize()` in `src/lib/labels.ts`                                                                            | `13ec236` |
| Browser tests | Two new tests counted rows twice                                                                                        | Next.js keeps the previous page in the DOM, hidden (React `<Activity>`)    | Tests count only visible elements (`visible()` in `e2e/support.ts`)                                                | `0e7e8ea` |
| Stress test   | A backup away the rest of a week was called in on that week's holiday, leaving no weekly off (3 of 1,500 random months) | `assignWork` treated a holiday as free, regardless of the weekly off       | Shared rule `holidayMustStayOff` in `weeklyOffRule.ts`, used by the generator and the suggestions (ASSUMPTIONS E8) | `d1ae789` |
| Code review   | Someone on leave approved later could be suggested as cover on a public holiday                                         | The validator only treated WORK cells as away, not HOLIDAY cells           | Approved absences override any cell that isn't already a day off                                                   | `d1ae789` |
| Code review   | After regenerating, the grid showed a person working on a leave day while coverage showed a gap                         | A manager's edit beat leave approved later; the validator did the opposite | Approved leave wins over an older edit, and the backup steps in (ASSUMPTIONS W2)                                   | `d1ae789` |
| Code review   | A stale page could "Apply suggestion" for someone no longer free                                                        | The server only checked the saved cell's status                            | The server re-checks that the gap is still open and the person is still suggested                                  | `d1ae789` |

None of the engine issues produced a silently wrong roster: the validator flagged each one. They
were cases where the generator, the validator and the suggestions disagreed. The demo month's
output is byte-for-byte identical before and after the fix.

Also: comments and docs that used "her" for named people now use the person's name.

---

## 6. How things were checked (prototyping and verification)

- **PGlite:** every migration first ran on an in-process Postgres 17 copy (constraint checks,
  reload, bad payloads) before being applied to the live database.
- **Throwaway runs on real data:** the calendar and the generator were run on the demo month to
  check real numbers (for example Lumen needs cover 31 days, Orbit 23).
- **Mutation checks:** bugs were put in on purpose (gap cost set to 0, preferences ignored, newly
  approved leave ignored, capacity ignored, the old UI bugs) to prove the tests fail, then the
  code was restored. Used in Steps 5, 6, 7, the browser tests and the engine hardening.
- **Live server checks:** Generate, Validate and Publish were called over HTTP on the deployed
  site, exactly as the buttons call them.
- **Scripted browser run:** a 19-step Playwright click-through of the live site (kept outside the
  repo at first), which became the `e2e/` suite.
- **Demo walk:** every scene of the video script was clicked through on the live site and the
  on-screen text copied into `DEMO_SCRIPT.md`.
- **Stress test (property-based):** a scratch script builds random months (3–40 people, 2–20
  brands, every calendar rule, holidays, overrides, leave of every status, unavailable days, and
  in a third of runs random manager edits). It checks each roster against its own copy of the
  rules:
  1. one entry per person per day
  2. approved absences respected, never invented
  3. work only on working days
  4. daily capacity
  5. only assigned, active brand-processes
  6. only on days that need cover
  7. one shift a day
  8. HOLIDAY only on public holidays
  9. weekly offs given
  10. coverage cells accurate
  11. every gap is an error
  12. no false alarms
  13. no gap someone free could have filled
  14. the generator never breaks a person's hard rule itself
  15. comp-offs exactly for holiday work
  16. determinism: same result on a re-run and with shuffled input; the validator agrees with
      generation
  17. every suggestion is free to take it, and applying it adds cover without breaking a rule
  18. leave approved after generation: the person is never counted or suggested as cover
  19. manual edits are kept, unless the person is now on approved leave

  Result after the fixes: 1,500 random months (500 with edits) pass every check: about 894,000
  roster entries, 126,000 gap cells and 22,600 applied suggestions. The old engine fails 90 of
  1,100. At double the team size (64 people, 73 brand-processes) a roster takes about 65 ms.
  The script is not in the repo yet; Dev can decide whether to add it as a permanent test.

- **Probes and snapshots:** each suspected bug was reproduced with a tiny script before fixing,
  and the demo month's full output was saved before the engine change and compared after.

---

## 7. Dev's questions and the answers

**How do I check what has been built?** Open the live app; read `docs/PROGRESS.md`; open any
commit on GitHub; or run it locally (`npm run dev`, `npm test`, `npm run typecheck`,
`npm run lint`).

**How long will it take? (17 Dec, 05:56)** About 16 hours at the pace of checking in before every
action, about 8 hours with one review per step, about 5 hours without stopping. Dev chose one
review per step; the build finished about an hour later.

**Are you sticking to CLAUDE.md?** Yes: the fixed stack, the architecture (pure engine, one
validator, errors vs warnings) and the 14-step plan. The only differences were allowed (npm) or
agreed (the seed split, extra written assumptions).

**Is the front end connected to the back end?** Yes. Every page reads live data from Supabase
and every button calls a Zod-checked server action that writes to it. The browser tests prove
it on the live site: adding a leave makes the Overview show the new gap.

**Should I add the GitHub repo in Supabase?** No. The integration applies migrations on every
push and can make a test database per branch. The schema is finished, the brief doesn't ask for
it, and a new integration that changes the database on every push could break the live demo
right before submission. A test database per branch is a good "what I'd improve" answer
(README answer 8).

**Is the project complete according to the PDF?** Yes, checked section by section: §2/§3A
(team, brands, pods, editable), §3B (all calendar rules, per-process calendars, day-specific
staffing, separate calendars), §3C (generation), §3D (all conflict kinds, errors vs warnings),
§3E (5 views, validated edits), §3F (both change scenarios), §4 (fictional data, assumptions
documented and configurable), §7/§8 (live app without login, public repo, README with the 8
answers). Note: the PDF writes the CC address as "talent@datastraw"; the email draft uses
`talent@datastraw.in`, matching the other two addresses.

**What is "AI-assisted explanations of scheduling conflicts"?** An optional, bold item in the
PDF's §6. Each conflict would get an "Explain with AI" button that sends only that conflict's
details to Claude, which explains why the gap exists, why the obvious fix won't work and what
the long-term fix is (for example: Inkwell Books runs every day with one person and no backup,
so add a permanent backup). The AI never decides or changes the roster; the manager still
clicks Assign. It needs an Anthropic API key (billed per use) and about 1–2 hours of work.

**Is the logic rock solid and deterministic?** Yes, with evidence: the stress test in section 6,
determinism checked with shuffled input, 104 unit tests and 27 browser tests. The three edge
cases it found are fixed (section 5), and the one honest limit is in section 4.

---

## 8. Lessons and gotchas

- **Next.js 16 with Cache Components:** anything that reads request data (`searchParams`,
  database queries) must sit inside `<Suspense>`. After client-side navigation the previous page
  stays in the DOM, hidden, so tests must look only at visible elements.
- **React 19:** a `<form action>` resets its fields after submitting, even when the server
  rejects the input. Use `onSubmit` + `startTransition` to keep what the user typed.
- **`npm run typecheck`** runs `next typegen` first, because page and layout prop types are
  generated.
- **Supabase:**
  - The CLI login needs a typed code, so Dev runs it in a real terminal.
  - `projects api-keys` masks secret keys unless you pass `--reveal`.
  - Queries return at most 1,000 rows, so `fetchAll.ts` pages through.
  - In the reset payload, every row of one table must use the same keys: a missing key becomes
    NULL, not the column default.
- **Secrets:** they live only in `.env.local` (git-ignored) and Vercel env vars, marked Secret.
  The service-role key is only ever imported by server code guarded by `server-only`.
- **The browser tests change the shared live demo** (they reset it before and after). Don't run
  them while a reviewer might be using the site.
- **Running engine scripts outside Next.js:** use
  `NODE_OPTIONS="--conditions=react-server" npx tsx --tsconfig tsconfig.json <file>` from the
  repo root.
- **Interview points:**
  - Why the engine is pure and deterministic, and why the AI only explains.
  - The weekly-off cost tiers, and why one validator is used everywhere.
  - How the tests were proven to bite (mutation checks).
  - What the stress test found, and why none of it was ever silent.

---

## 9. Open items

**Dev's part (submission):**

1. Record the 3–5 minute video with `docs/DEMO_SCRIPT.md`. Press **Reset demo data** before and
   after recording; upload to YouTube as Unlisted.
2. Add the video and LinkedIn links to `docs/SUBMISSION_EMAIL.md` (Claude can add them, and the
   video link in the README, once Dev shares them).
3. Send the email from Dev's own account (recipients and subject are in the draft).
4. Rehearse explaining how it works and why (T1). Claude can quiz Dev with likely interview
   questions.

**Optional, when Dev says go:**

- **Explain with AI:** first record it in CLAUDE.md. It needs an `ANTHROPIC_API_KEY` set in Vercel
  (server-only, never `NEXT_PUBLIC_`), an input-size cap, a simple rate limit, and it sends only
  the conflict's context. It explains; it never decides.
- **Stress test:** turn the scratch script into a permanent test in the repo.

**Starting a new session:** read `CLAUDE.md`, then `docs/PROGRESS.md`, then this file. Check
`git log --oneline -5` and the live site. Run `npm run typecheck && npm run lint && npm test`
before changing anything.

---

## 10. Later on 17 Dec (after 09:35)

- **Comments for learning:** every file got a `[LAYER]` / What / Why header and block-by-block
  comments; `docs/CODE_MAP.md` (which file is which) and `docs/CODE_WALKTHROUGH.md` (a beginner
  tour with line links and ten interview questions) were written. CLAUDE.md §3 records that the
  comments must be kept up to date.
- **Full audit:** every doc, the CLAUDE.md cautions and edge cases were checked. Two engine edge
  cases (a paused brand-process after generation; comp-offs for leave approved later) and stale
  walkthrough line links were fixed. Details and the one open question are in `docs/PROGRESS.md`
  ("Full audit"). Unit tests: 107.
