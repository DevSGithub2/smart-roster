# Code walkthrough: how the Smart Roster works, file by file

Written for someone new to full-stack development. It explains **what each part of the code does
and why**, in plain English, with links to the exact lines. Read it next to the code: click a link,
read the lines, come back.

- For a one-page map of which file is which, see [CODE_MAP.md](CODE_MAP.md).
- Line links point at the code as of this writing. If a link is a few lines off after a later
  change, search the file for the function name.

**Contents**

0. [Words you need first](#0-words-you-need-first)
1. [The big picture: one click, end to end](#1-the-big-picture-one-click-end-to-end)
2. [The database (Supabase)](#2-the-database-supabase)
3. [Server code that talks to the database](#3-server-code-that-talks-to-the-database)
4. [The scheduling engine (the brain)](#4-the-scheduling-engine-the-brain)
5. [Services: connecting the database and the engine](#5-services-connecting-the-database-and-the-engine)
6. [The bridge: server actions, Zod and the CSV route](#6-the-bridge-server-actions-zod-and-the-csv-route)
7. [The frontend: what the manager sees](#7-the-frontend-what-the-manager-sees)
8. [Demo data](#8-demo-data)
9. [Tests](#9-tests)
10. [Ten questions you may be asked](#10-ten-questions-you-may-be-asked)

---

## 0. Words you need first

| Word                         | What it means here                                                                                                                                                                                              |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Next.js (App Router)**     | The framework. Each folder under `src/app/` is a URL; a `page.tsx` in it is that page. Frontend and backend live in one project.                                                                                |
| **Server Component**         | The default kind of React component. It runs **on the server**, can read the database directly, and sends finished HTML to the browser. No JavaScript for it is sent to the browser.                            |
| **Client Component**         | A component whose file starts with `"use client"`. Its code is sent to and **runs in the browser**, so it can react to clicks, keep state (`useState`) and read the URL. Used only where interaction is needed. |
| **Server Action**            | A function in a file that starts with `"use server"`. The browser can call it like a normal function, but it **runs on the server**. Next.js turns the call into a network request for us. It is our "API".     |
| **Suspense**                 | `<Suspense fallback={...}>` shows a placeholder (a skeleton) while the part inside is still loading data.                                                                                                       |
| **Zod**                      | A library that checks data has the right shape (e.g. "this is a UUID", "month looks like 2027-01"). We check **every** input on the server with it, because anyone can send anything to a server action.        |
| **Supabase**                 | Hosted PostgreSQL (a database) plus tools. We talk to it with the `@supabase/supabase-js` library, only from the server.                                                                                        |
| **Migration**                | A `.sql` file that changes the database structure (create a table, add a column). Applied once, in date order.                                                                                                  |
| **RLS (Row Level Security)** | A Postgres feature that blocks access to rows unless a policy allows it. We turn it **on with no policies**, so the public key can't read anything; only our server, with the secret key, can.                  |
| **RPC / SQL function**       | A function stored inside the database. We call it with `db().rpc("name", {...})`. A function runs as **one transaction**: either everything in it happens, or nothing does.                                     |
| **Pure function**            | A function that only uses its inputs and returns a result: no database, no network, no clock, no randomness. Same input always gives the same output. The whole scheduling engine is pure.                      |
| **Deterministic**            | Same input → same roster, every time. We get this by always sorting lists (by id) before looping over them.                                                                                                     |
| **`Map` / `Set`**            | JavaScript lookup tables. `Map` = key → value (like a dictionary). `Set` = a list with no duplicates and a fast "is this in it?" check. The engine uses them everywhere for speed.                              |
| **`Promise.all([...])`**     | Start several slow things (database queries) at once and wait for all of them, instead of one after another.                                                                                                    |
| **Brand-process**            | One process run for one brand, e.g. "Lumen Skincare · CS". This is the unit that needs coverage.                                                                                                                |

---

## 1. The big picture: one click, end to end

```
 BROWSER                      VERCEL SERVER                                       SUPABASE
 client components ──click──► server actions (Zod) ──► services ──► db/* ──────►  Postgres
                                                          │
                                                          └──► ENGINE (pure: generate, validate,
                                                                suggest; no database, no UI)
```

What happens when the manager presses **Generate**:

1. **Browser.** The button lives in
   [RosterActions.tsx](../src/components/layout/RosterActions.tsx#L55-L72). It calls
   `generateRosterAction(month)`.
2. **Server action.** [features/roster/actions.ts:63-73](../src/features/roster/actions.ts#L63-L73)
   checks the month with Zod, then calls the service inside `run()`, which catches errors and
   refreshes every page afterwards ([lines 38-55](../src/features/roster/actions.ts#L38-L55)).
3. **Service.** [rosterService.ts:40-54](../src/server/services/rosterService.ts#L40-L54):
   - loads the month's data and the existing roster **at the same time** (`Promise.all`);
   - keeps any cells the manager edited by hand (`lockedEntries`);
   - calls the engine: `generateRoster(input, { lockedEntries })`;
   - saves the result as a draft.
4. **Database read.** [monthData.ts](../src/server/db/monthData.ts#L36-L126) runs 11 reads in
   parallel, and [toSchedulerInput.ts](../src/server/db/toSchedulerInput.ts#L45-L113) converts the
   rows into the engine's input format.
5. **Engine.** [generate.ts](../src/lib/scheduler/generate.ts#L23-L91) builds the roster, then
   [validate.ts](../src/lib/scheduler/validate.ts#L185-L214) finds every conflict.
6. **Database write.** [rosters.ts:100-114](../src/server/db/rosters.ts#L100-L114) calls the SQL
   function `save_roster_draft`, which replaces the month's entries and conflicts in one
   transaction.
7. **Back in the browser.** A toast shows "Draft roster generated · 99.4% covered · 6 errors".
   Because the action refreshed the pages, the grid and conflict list now show the new roster.

**Why it's split this way:** each layer has one job. The engine doesn't know the database exists,
so it can be tested alone and reused after every edit. The database code doesn't know the rules.
The screens only display what the services give them.

---

## 2. The database (Supabase)

All of it is in [`supabase/migrations/`](../supabase/migrations). Four files, applied in date order.

### 2.1 The tables: [initial_schema.sql](../supabase/migrations/20261216120000_initial_schema.sql)

The file header ([lines 4-11](../supabase/migrations/20261216120000_initial_schema.sql#L4-L11))
explains the key idea: the **operating calendar** (when a brand needs people) lives on
`brand_processes`; the **employee schedule** (when a person can work) lives on `employees`,
`leaves`, `comp_offs` and `availability`. The engine matches the two. This is requirement **B7**.

**Enums** ([lines 17-34](../supabase/migrations/20261216120000_initial_schema.sql#L17-L34)): fixed
lists of allowed values, e.g. `calendar_rule` can only be `ALL_DAYS`, `HOLIDAYS_OFF`,
`SUNDAYS_AND_HOLIDAYS_OFF` or `CUSTOM`. The database itself refuses anything else.

**Group 1: the organisation**

| Table             | Lines                                                                         | What it stores                                                                                                        | Worth noticing                                                                                                                                                |
| ----------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pods`            | [40-48](../supabase/migrations/20261216120000_initial_schema.sql#L40-L48)     | Pod name and its lead                                                                                                 | Pods and employees point at each other, so the lead's foreign key is added later ([68-70](../supabase/migrations/20261216120000_initial_schema.sql#L68-L70)). |
| `employees`       | [50-66](../supabase/migrations/20261216120000_initial_schema.sql#L50-L66)     | Name, pod, role, weekly offs, preferred off days, daily capacity                                                      | `check (...)` rules: weekly offs 0–3, capacity 1–20. `on delete restrict`: a pod can't be deleted while people are in it.                                     |
| `brands`          | [72-78](../supabase/migrations/20261216120000_initial_schema.sql#L72-L78)     | Brand name and pod                                                                                                    |                                                                                                                                                               |
| `processes`       | [81-86](../supabase/migrations/20261216120000_initial_schema.sql#L81-L86)     | CS, ACC, RET, NDR + custom                                                                                            | Code must be capitals (a regex check).                                                                                                                        |
| `brand_processes` | [89-109](../supabase/migrations/20261216120000_initial_schema.sql#L89-L109)   | One row per process a brand runs: its calendar rule, min staff, weekday rules (`day_rules`, e.g. `{"SAT": 2}`), shift | `unique (brand_id, process_id)`: a brand can't have CS twice. A CUSTOM calendar must list at least one day (lines 106-108).                                   |
| `assignments`     | [112-119](../supabase/migrations/20261216120000_initial_schema.sql#L112-L119) | Who covers which brand-process, as `primary` or `backup`                                                              | This is how one employee can cover several brands (A4).                                                                                                       |

**Group 2: availability**

| Table                | Lines                                                                         | What it stores                                                                                                                      |
| -------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `holidays`           | [126-131](../supabase/migrations/20261216120000_initial_schema.sql#L126-L131) | Public holidays (each brand-process's calendar rule decides what a holiday means for it)                                            |
| `coverage_overrides` | [134-142](../supabase/migrations/20261216120000_initial_schema.sql#L134-L142) | "On this date, this brand-process needs N people" (e.g. a sale day)                                                                 |
| `leaves`             | [145-155](../supabase/migrations/20261216120000_initial_schema.sql#L145-L155) | Leave from/to, type, status. Only `approved` affects the roster. `check (end_date >= start_date)`                                   |
| `comp_offs`          | [159-170](../supabase/migrations/20261216120000_initial_schema.sql#L159-L170) | Earned by working a holiday; using one creates an approved comp-off leave. `unique (employee_id, earned_on)` stops double-crediting |
| `availability`       | [173-181](../supabase/migrations/20261216120000_initial_schema.sql#L173-L181) | One-off "can't work this day" (training, outage)                                                                                    |

**Group 3: the roster the engine produces**

| Table            | Lines                                                                         | What it stores                                                                                                                                                                                                      |
| ---------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rosters`        | [189-198](../supabase/migrations/20261216120000_initial_schema.sql#L189-L198) | One per month: draft or published, timestamps                                                                                                                                                                       |
| `roster_entries` | [201-216](../supabase/migrations/20261216120000_initial_schema.sql#L201-L216) | What one employee does on one day: status + the brand-processes they cover (an array). `unique (roster_id, employee_id, date)` = one entry per person per day. Only a WORK day may list brand-processes (line 215). |
| `conflicts`      | [218-230](../supabase/migrations/20261216120000_initial_schema.sql#L218-L230) | Each problem found: type, severity, message, suggested cover (JSON)                                                                                                                                                 |

**Indexes** ([lines 236-248](../supabase/migrations/20261216120000_initial_schema.sql#L236-L248)):
like a book's index, they make "all entries of this roster on this date" fast. Postgres doesn't
create them for foreign keys automatically, so we add them for the queries the app actually runs.

**RLS** ([lines 255-268](../supabase/migrations/20261216120000_initial_schema.sql#L255-L268)):
switched on for every table with no policies, so the public key can't read or write anything.

**Why constraints in the database too?** Zod checks inputs in the app, and the database checks
again. If a bug ever slipped past Zod, bad data still couldn't get in.

### 2.2 Reset demo data: [reset_demo_data.sql](../supabase/migrations/20261216160000_reset_demo_data.sql)

A SQL function that empties every table and loads a new dataset, **in one transaction**, so a
failed reset changes nothing.

- [Lines 19-22](../supabase/migrations/20261216160000_reset_demo_data.sql#L19-L22): tables are
  loaded parents first (pods before employees before assignments), so every foreign key exists.
- [Line 27-29](../supabase/migrations/20261216160000_reset_demo_data.sql#L27-L29): `truncate` empties all
  tables at once.
- [Lines 33-51](../supabase/migrations/20261216160000_reset_demo_data.sql#L33-L51): for each table,
  insert the rows from the JSON payload. `format('%I', ...)` safely quotes column names, so the JSON
  can't inject SQL.
- [Lines 54-57](../supabase/migrations/20261216160000_reset_demo_data.sql#L54-L57): set pod leads
  last (pods and employees point at each other).
- [Lines 62-63](../supabase/migrations/20261216160000_reset_demo_data.sql#L62-L63): only the
  server's secret key may call it.

The data itself is built in TypeScript ([buildSeed.ts](../src/server/seed/buildSeed.ts)), so it is
type-checked and tested.

### 2.3 New conflict type: [weekly_off_missing_conflict.sql](../supabase/migrations/20261217090000_weekly_off_missing_conflict.sql)

One line: adds `WEEKLY_OFF_MISSING` to the list of conflict types (someone got fewer weekly offs
than they're owed).

### 2.4 Saving and publishing: [roster_persistence.sql](../supabase/migrations/20261217120000_roster_persistence.sql)

Three SQL functions. Each one runs as a single transaction, so a roster is never half-saved.

- **`replace_roster_conflicts`** ([lines 13-27](../supabase/migrations/20261217120000_roster_persistence.sql#L13-L27)):
  delete a roster's conflicts and insert the new list. `jsonb_to_recordset` turns the JSON array we
  send into table rows.
- **`save_roster_draft`** ([lines 33-58](../supabase/migrations/20261217120000_roster_persistence.sql#L33-L58)):
  create the month's roster or, if it exists, set it back to draft (`on conflict (month) do
update`), then replace all its entries and conflicts.
- **`publish_roster`** ([lines 62-89](../supabase/migrations/20261217120000_roster_persistence.sql#L62-L89)):
  mark it published, store the final conflicts, and credit comp-offs for holidays worked. It only
  replaces this roster's _unused_ comp-offs (line 83), never ones already used or added by hand.

---

### 2.5 Notification history: [activity_log.sql](../supabase/migrations/20261218090000_activity_log.sql)

One table, `activity_log`: one row per manager action (generate, validate, publish, a cell edit,
assign cover, a change on a management page, reset). Columns: `kind` (which action, picks the
icon), `tone` (success / warning / info, picks the colour), `title`, `detail`, `month` (to link to)
and `read_at` (null = unread). Locked like every table: RLS on, no policies, server key only.
Reset demo data does **not** empty it, so the reset itself shows in the history.

### 2.6 One transaction per edit: [roster_edit_transaction.sql](../supabase/migrations/20261218120000_roster_edit_transaction.sql)

Before this, saving a manual edit was three separate writes (the cell, the conflicts, the status),
and two managers editing at once could overwrite each other.

- **`rosters.version`** ([line 15](../supabase/migrations/20261218120000_roster_edit_transaction.sql#L15)):
  a counter that goes up on every change to a roster (generate, publish, edit). `save_roster_draft` and
  `publish_roster` are redefined to bump it.
- **`save_manual_edit`** ([lines 81-127](../supabase/migrations/20261218120000_roster_edit_transaction.sql#L81-L127)):
  locks the roster row (`for update`, line 95), and if the version the page was drawn from is no longer
  the current one, raises SQLSTATE `40001` ("someone else changed it first", line 101) instead of
  writing. Otherwise it saves the cell, replaces the conflicts and bumps the version, all in one
  transaction. Only the server's key may run it (lines 126-127).

### 2.7 The limit on days in a row: [work_run_limit.sql](../supabase/migrations/20261218150000_work_run_limit.sql)

- A new conflict type, `TOO_MANY_CONSECUTIVE_DAYS` ([line 10](../supabase/migrations/20261218150000_work_run_limit.sql#L10)).
- **`company_settings`** ([lines 15-23](../supabase/migrations/20261218150000_work_run_limit.sql#L15-L23)):
  a table that can only ever hold one row (`id boolean primary key check (id)`), with the limit
  (default 6, allowed 2-14). Locked like every table: RLS on, server key only.
- `reset_demo_data` is redefined so that "Reset demo data" also restores the limit to 6.
  [20261218160000_fix_reset_company_settings.sql](../supabase/migrations/20261218160000_fix_reset_company_settings.sql)
  is a one-line follow-up: the database refuses an `UPDATE` with no `WHERE`, so the reset line needed
  `where id`. (A local test database doesn't enforce that guard, so the browser tests caught it.)

## 3. Server code that talks to the database

Everything in `src/server/` starts with `import "server-only"`. If a client component ever imported
one of these files, **the build would fail**, so the secret key can't leak to the browser.

### 3.1 Secrets: [env.ts](../src/server/env.ts)

Reads `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from the environment (`.env.local` on your
Mac, Vercel's settings when live) and checks them with Zod. It is called the first time the
database is used, not when the file loads, so `next build` works without secrets. If a key is
missing you get a clear message instead of a confusing Supabase error.

### 3.2 The connection: [client.ts](../src/server/db/client.ts#L21-L30)

`db()` creates **one** Supabase client and reuses it (the `if (client) return client;` line).
`createClient<Database>` is typed with the generated
[database.types.ts](../src/server/db/database.types.ts), so a typo in a table or column name is a
TypeScript error. `persistSession: false`: there are no user logins; the server acts as the manager.

### 3.3 Never lose rows: [fetchAll.ts](../src/server/db/fetchAll.ts#L12-L25)

Supabase returns at most 1,000 rows per request. A month's roster is about 1,000 entries
(32 people × 31 days = 992), so a plain query could silently cut rows off. `fetchAll` asks for rows
0–999, then 1,000–1,999, and so on, until a page comes back short.

### 3.4 Load a month: [monthData.ts](../src/server/db/monthData.ts#L36-L126)

`loadSchedulerInput(month)` runs **11 reads at once** with `Promise.all`: employees, brands,
processes, brand-processes, assignments, the month's holidays, overrides, leaves and unavailable days,
and two more for the limit on days in a row: the company settings
([settings.ts](../src/server/db/settings.ts)) and `loadWorkRunBefore`
([23-30](../src/server/db/monthData.ts#L23-L30)), which reads the **previous month's** saved roster
(only its last 14 days) and works out how many days in a row each person has already worked going into
this month. With no earlier roster, everyone starts at 0. Date tables are filtered to the month
(`.gte("date", first).lte("date", last)`). Leaves use an overlap test (line 89): a leave from
28 Dec to 3 Jan matters for January too.

**Why:** "batch reads, never one query per day or per cell" (CLAUDE.md §11). One month = 11 reads,
whether the team has 30 people or 300.

### 3.5 Rows → engine input: [toSchedulerInput.ts](../src/server/db/toSchedulerInput.ts)

The database uses `snake_case` columns (`pod_id`); the engine uses `camelCase` (`podId`). This file
is the only place that knows both.

- [Lines 33-43](../src/server/db/toSchedulerInput.ts#L33-L43): `day_rules` is free-form JSON in the
  database, so it's checked with Zod; a bad value is ignored with a warning instead of crashing.
- [Lines 50-72](../src/server/db/toSchedulerInput.ts#L50-L72): each brand-process gets its brand's
  name, pod and process code attached, so the engine needs no extra lookups. A paused brand pauses
  all its processes (line 66).
- [Lines 107-109](../src/server/db/toSchedulerInput.ts#L107-L109): only "not available" days are passed
  on. The limit and the carried-in days arrive ready-made from monthData.ts and are passed through.

It's pure (no database calls), so it has its own unit tests.

### 3.6 Rosters: [rosters.ts](../src/server/db/rosters.ts)

- **Reads:** `getRoster` ([21-29](../src/server/db/rosters.ts#L21-L29): the month's roster row, with
  its `version`), `getRosterEntries` ([33-54](../src/server/db/rosters.ts#L33-L54): all its cells,
  paged; optionally only from one date, for last month's tail), `getStoredConflictKeys`
  ([57-72](../src/server/db/rosters.ts#L57-L72): the last saved conflicts, used to count "new /
  resolved").
- **Writes** ([lines 74-175](../src/server/db/rosters.ts#L74-L175)): `saveDraftRoster`,
  `replaceConflicts` and `publishRoster` each call one SQL function from §2.4.
  `saveManualEdit` ([160-175](../src/server/db/rosters.ts#L160-L175)) saves one edited cell with
  `is_manual_override: true` so regeneration keeps it, replaces the conflicts, and moves a published
  roster back to draft, **all in one transaction** (`save_manual_edit`). It returns the roster's new
  version, so a fix that changes several cells ("Give day off", §5.2) can save them one after
  another. The caller passes the roster
  `version` its page was drawn from; if someone changed the roster since, the database refuses, and
  this file turns that into `StaleRosterError`
  ([147](../src/server/db/rosters.ts#L147)) so the manager is told to reload instead of overwriting.

### 3.7 Management pages: [admin.ts](../src/server/db/admin.ts)

Generic insert / update / delete / list for any management table.
`friendly()` ([lines 16-39](../src/server/db/admin.ts#L16-L39)) turns Postgres error codes into
sentences: `23505` (duplicate) → "That already exists", `23503` (still referenced) → "It is still
in use… move or remove those first". The technical error goes to the server log.

---

## 4. The scheduling engine (the brain)

Folder: [`src/lib/scheduler/`](../src/lib/scheduler). **Pure TypeScript: no database, no UI, no
network.** This is the part reviewers will care about most.

Two main functions:

- `generateRoster(input) → { entries, coverage, conflicts, compOffsEarned }`
- `validateRoster(input, entries) → { coverage, conflicts }`, the **same** checker used after
  generation, after every manual edit, and on every page load.

### 4.1 The shapes: [types.ts](../src/lib/scheduler/types.ts)

Read this file first: it describes the engine's whole input and output.

- `Employee` ([23-37](../src/lib/scheduler/types.ts#L23-L37)): `weeklyOffCount` is a **hard** rule,
  `preferredOffDays` is a **soft** preference, `maxBrandProcessesPerDay` is their daily capacity.
- `BrandProcess` ([40-58](../src/lib/scheduler/types.ts#L40-L58)): its calendar rule, min staff,
  weekday rules, shift.
- `SchedulerInput` ([83-99](../src/lib/scheduler/types.ts#L83-L99)): everything for one month.
- `RosterEntry` ([112-119](../src/lib/scheduler/types.ts#L112-L119)): one person, one day, a status,
  and the brand-processes covered. `WORK` with an empty list = on duty, free to help.
- `CoverageCell` ([124-131](../src/lib/scheduler/types.ts#L124-L131)): one brand-process on one
  day: needed, assigned, and `MET` / `SHORT` / `UNCOVERED`.
- `ConflictType` ([141-152](../src/lib/scheduler/types.ts#L141-L152)): the 8 kinds of problem, each
  tagged with its requirement (D1–D7).
- `Severity` ([155](../src/lib/scheduler/types.ts#L155)): `error` = a hard rule is broken;
  `warning` = a preference isn't met.
- `Conflict` ([167-177](../src/lib/scheduler/types.ts#L167-L177)): a plain-English `message` and
  `candidates` (who could fix it). Empty candidates = needs a manager decision (D8).

### 4.2 Dates: [dates.ts](../src/lib/scheduler/dates.ts)

Dates are plain strings like `"2027-01-18"`, and all maths runs in UTC, so a server in another time
zone can never shift a date by a day.

- `weekdayOf` ([28-31](../src/lib/scheduler/dates.ts#L28-L31)): JavaScript counts Sunday as 0; we
  start weeks on Monday, hence `+ 6) % 7`.
- `monthDays` ([40-45](../src/lib/scheduler/dates.ts#L40-L45)): every date of the month. Trick:
  "day 0 of next month" is the last day of this month.
- `weeksOfMonth` ([53-60](../src/lib/scheduler/dates.ts#L53-L60)): groups the month into Monday–
  Sunday weeks; the first and last week can be partial.

### 4.3 When is cover needed? [calendar.ts](../src/lib/scheduler/calendar.ts)

This is the **operating calendar** side. It knows nothing about employees.

- `isOperatingDay` ([9-29](../src/lib/scheduler/calendar.ts#L9-L29)): a `switch` on the calendar
  rule. `ALL_DAYS` → always (B1). `HOLIDAYS_OFF` → not on holidays (B2).
  `SUNDAYS_AND_HOLIDAYS_OFF` → not Sundays or holidays (B3). `CUSTOM` → only the listed weekdays.
- `requiredStaff` ([36-48](../src/lib/scheduler/calendar.ts#L36-L48)): how many people on this
  date. Order of priority: paused → 0; a date override wins (even on a closed day, e.g. a holiday
  sale); closed by the calendar → 0; a weekday rule like `{SAT: 2}` (B5); otherwise `minStaff`.
- `buildCoverageRequirements` ([57-78](../src/lib/scheduler/calendar.ts#L57-L78)): builds
  `date → (brand-process → people needed)` for the whole month. Brand-processes are **sorted by id**
  first (line 64), so the result is always in the same order: this is where determinism starts.

### 4.4 Who is away? [availability.ts](../src/lib/scheduler/availability.ts)

The first half of the **employee schedule** side.

- `buildAbsences` ([16-44](../src/lib/scheduler/availability.ts#L16-L44)) produces
  `employee → (date → reason)`.
- Only **approved** leave counts (line 33). Pending and rejected leave is ignored.
- A leave across two months: only this month's days are marked (lines 35-37, via `isInMonth`).
- If two records cover the same day, the stronger reason wins: leave > comp-off > unavailable
  (`PRIORITY`, line 14).

Weekly offs are **not** decided here: choosing them depends on coverage, so the generator does it.

### 4.5 Lookups built once: [context.ts](../src/lib/scheduler/context.ts)

`buildContext` ([51-102](../src/lib/scheduler/context.ts#L51-L102)) prepares the lookup tables every
other step needs, so nothing searches through lists over and over:

- `primaries` / `backups`: brand-process → the people who cover it;
- `primaryOf` / `backupOf`: person → what they cover;
- `required` (from calendar.ts) and `absences` (from availability.ts).

Backups are sorted floaters first, then agents, then pod leads (`BACKUP_ORDER`, line 30): floaters
exist to cover gaps, and pod leads should be asked last. Inactive people and paused brand-processes
are dropped here (line 64).

### 4.6 The roster being built: [plan.ts](../src/lib/scheduler/plan.ts)

`RosterPlan` is a grid of cells, one per person per day, stored in a `Map` with the key
`"employeeId|date"`. An empty cell means "on duty, nothing decided yet".

- `isOff` ([31-34](../src/lib/scheduler/plan.ts#L31-L34)): away all day? A public HOLIDAY is
  deliberately _not_ "off" here: a backup can still be called in on a holiday (and earns a
  comp-off).
- `canTakeWork` ([37-40](../src/lib/scheduler/plan.ts#L37-L40)): not off, and not a cell the
  manager locked by editing it.
- `assign` ([47-56](../src/lib/scheduler/plan.ts#L47-L56)): add a brand-process to the person's day.

### 4.7 The generator: [generate.ts](../src/lib/scheduler/generate.ts)

The header ([lines 4-12](../src/lib/scheduler/generate.ts#L4-L12)) lists the phases. The function
([23-91](../src/lib/scheduler/generate.ts#L23-L91)) does them in order, each one filling more cells:

1. **Manager edits first** ([37-50](../src/lib/scheduler/generate.ts#L37-L50)): cells the manager
   edited are kept and `locked`, _unless_ leave was approved for that day afterwards: leave is a
   hard fact and wins. A brand-process paused since the edit is dropped from the cell.
2. **Absences** ([52-58](../src/lib/scheduler/generate.ts#L52-L58)): leave, comp-off, unavailable.
3. **Days with nothing to do** (`markDaysWithoutWork`, line 62): if none of someone's brands
   operate that day, it becomes a HOLIDAY (public holiday) or counts as their weekly off.
4. **Weekly offs** (`planWeeklyOffs`, line 63): see 4.8.
5. **Work** (`assignWork`, line 64): see 4.9.
6. **Idle closed days** (`settleIdleClosedDays`, line 65): a backup's own closed day that nobody
   needed them on becomes their weekly off (see 4.8).
7. **Turn the grid into entries** ([67-82](../src/lib/scheduler/generate.ts#L67-L82)): an untouched
   cell becomes `WORK` with nothing assigned (on duty, free).
8. **Check it** ([84-90](../src/lib/scheduler/generate.ts#L84-L90)): the generator never marks its
   own homework. It calls the same `validateRoster` used everywhere else, and works out the
   comp-offs earned.

### 4.8 Choosing weekly offs: [weeklyOffs.ts](../src/lib/scheduler/weeklyOffs.ts)

**The idea:** how many offs a person gets each week is a **hard** rule. _Which_ day it falls on is
chosen by **cost**: for each possible day, "how much would it hurt if they were off?" The cheapest
day wins.

The costs ([lines 15-22](../src/lib/scheduler/weeklyOffs.ts#L15-L22)):

| Cost                     | When                                                      | Why this size                                              |
| ------------------------ | --------------------------------------------------------- | ---------------------------------------------------------- |
| `gap: 100,000`           | Nobody could cover their brand if they're off             | Huge, so a gap always loses                                |
| `tooLongStretch: 10,000` | That day would leave a run of work over the company limit | A hard rule, but a client gap is worse                     |
| `notPreferred: 500`      | It isn't their preferred day                              | Matters, but less than a stretch                           |
| `backupNeeded: 100`      | A backup would have to step in                            | Better avoided, but acceptable                             |
| `backupWantedOff: 10`    | That backup prefers that weekday off                      | Breaks a tie in the backup's favour                        |
| `crowding: 1` per person | Others are already off that day                           | Spreads offs out, so co-workers don't all take Sunday (B6) |

So: **client coverage beats the limit on days in a row, which beats a preferred day off** (D7, E9).

- `coverageCost` ([46-84](../src/lib/scheduler/weeklyOffs.ts#L46-L84)): for each brand-process they're
  primary on, would the others (or the backups) still cover? Then the same for the ones they back up.
- `stretchCost` ([98-122](../src/lib/scheduler/weeklyOffs.ts#L98-L122)): would this day leave a run of
  working days longer than the limit? It looks at the rest days of this week (a holiday counts), at the
  stretch after the month's last rest day, and, because the same weekday repeats every week, at what
  that choice would mean in the last week of the month. Days from last month count too.
- `offCost` ([125-150](../src/lib/scheduler/weeklyOffs.ts#L125-L150)) adds these up with the preference
  and the crowding.
- `markDaysWithoutWork` ([159-186](../src/lib/scheduler/weeklyOffs.ts#L159-L186)): see phase 3 above.
  Floaters and pod leads have no brand of their own, so they're on duty unless it's a holiday.
- `settleIdleClosedDays` ([194-208](../src/lib/scheduler/weeklyOffs.ts#L194-L208)): the last step. A
  backup keeps a closed day of their own undecided in case a colleague's brand needs them; if nobody
  did, it becomes their weekly off, as it already was for people who aren't backups. Otherwise an idle
  Sunday would count as a day worked.
- `planningOrder` ([220-240](../src/lib/scheduler/weeklyOffs.ts#L220-L240)): who chooses first in a
  week. People with their own brands before floaters and pod leads (who must stay free for backup
  work), and among them the **most constrained first**: someone with no real choice (on leave most of
  the week) goes before someone with seven days to pick from, who would otherwise take their only day.
- `planWeeklyOffs` ([255-286](../src/lib/scheduler/weeklyOffs.ts#L255-L286)): week by week, person by
  person. For each off still owed it tries every undecided day and keeps the cheapest; a tie keeps the
  earlier date, after their closed own days (`tryOrder`).

Shared rules live in [weeklyOffRule.ts](../src/lib/scheduler/weeklyOffRule.ts): a week at the edge of
the month with fewer than 4 days doesn't earn an off, and `holidayMustStayOff`
([29-49](../src/lib/scheduler/weeklyOffRule.ts#L29-L49)) stops anyone being called in on a holiday in a
week where they haven't had their weekly off yet, or where working it would join two stretches into
one over the limit. It lives in one file so the generator, the validator and the suggestions can
never disagree.

**Counting days in a row** is also one file, [workRuns.ts](../src/lib/scheduler/workRuns.ts): only a
`WORK` day counts, and a weekly off, leave, comp-off, unavailable day or holiday ends a stretch.
`workDaysBefore` and `workDaysAfter` count around one date, `workRuns` lists every stretch of a month
(adding the days carried in from last month to the one that starts on the 1st), and `trailingWorkRuns`
works out those carried-in days from last month's roster.

### 4.9 Assigning work: [assignWork.ts](../src/lib/scheduler/assignWork.ts)

Day by day ([assignWork, 139-152](../src/lib/scheduler/assignWork.ts#L139-L152)), three passes:

- **Pass 1, primaries**: each brand-process still short is filled from its own primaries, up to the
  minimum staff.
- **Pass 2, backups**: where it is still short, its _listed_ backups step in, but only up to the
  shortfall. **Fair share**: floaters are asked first, then agents, then pod leads, and within each
  group whoever has been called in the fewest days so far this month goes first
  ([askOrder, 85-92](../src/lib/scheduler/assignWork.ts#L85-L92)). A person called in for two
  brands on one day counts once. Ties go by id, so the roster stays deterministic.
- **Pass 3, extra hands**: primaries with spare capacity join their own brand-processes beyond the
  minimum.

In passes 1 and 2 the **scarcest brand-process goes first**
([scarcestFirst, 59-75](../src/lib/scheduler/assignWork.ts#L59-L75)): the one with the fewest free
people compared with how many it is missing. Without that, a person who could cover two
brand-processes was used up on the one that had other options, and the other was left empty.

`canCover` ([20-40](../src/lib/scheduler/assignWork.ts#L20-L40)) is the hard-rule gate. Someone can
take a brand-process only if they're not off or locked, the holiday rule allows it (including the
limit on days in a row), they have capacity left, and it's the **same shift** as their other work
that day (D2).

**What it does NOT do:** put random people on work they weren't set up for. Remaining gaps stay
gaps; the validator reports them and _suggests_ people, and the manager decides. This is the
"human in control" design.

### 4.10 The checker: [validate.ts](../src/lib/scheduler/validate.ts)

`validateRoster` ([185-214](../src/lib/scheduler/validate.ts#L185-L214)) works on **any** roster:
just generated, edited by hand, or generated before a new leave was approved. It never changes the
roster; it only reports.

1. **`reconcile`** ([29-49](../src/lib/scheduler/validate.ts#L29-L49)): if the saved roster shows
   someone working on a day they now have approved leave, treat them as away. This is how a late
   leave shows up straight away (F3). The reverse too: if the roster shows a leave, comp-off or
   unavailable day that is no longer on record (cancelled after generation), the person is free
   again (`freedStatus`, [66-68](../src/lib/scheduler/validate.ts#L66-L68): a holiday on a public
   holiday, otherwise working with nothing assigned, "• free to cover"); a cell the manager set by
   hand is left alone. It also drops people no longer active, and brand-processes
   paused or deleted since the roster was made (they need no cover, so they must not count toward
   anyone's daily limit or shifts). `reconcileRoster`
   ([75-77](../src/lib/scheduler/validate.ts#L75-L77)) exposes this for Publish (5.1).
2. **Coverage** (`computeCoverage` in [coverage.ts](../src/lib/scheduler/coverage.ts#L8-L35)): for
   every required day and brand-process, count who covers it → `MET` / `SHORT` / `UNCOVERED` (C3).
3. **Coverage conflicts** (`coverageConflicts`, [96-132](../src/lib/scheduler/validate.ts#L96-L132)):
   one error per short day, with a message in three parts: what's wrong ("needs 1 person on Mon
   18 Jan, but nobody is covering it"), why (`explainShortfall`: "Priya is on leave"), and what to do
   ("Could cover: Arjun…" or "Nobody available can cover it: needs a manager decision"). The type
   depends on the cause ([85-91](../src/lib/scheduler/validate.ts#L85-L91)): someone away →
   `OFF_OR_LEAVE_ON_REQUIRED_DAY` (D3); nobody at all → `NO_COVERAGE` (D1); some but not enough →
   `UNDER_MIN_STAFF` (D4).
4. **Multi-brand gaps** (`multiBrandConflicts`, [135-181](../src/lib/scheduler/validate.ts#L135-L181)):
   one person away who is primary on 2+ brands that need them that day (D5). Error if 2+ brands are
   left uncovered, warning if only one is.
5. **Per-person checks** ([employeeChecks.ts](../src/lib/scheduler/employeeChecks.ts)):
   - `OVER_CAPACITY`: more brand-processes than their daily limit (D2);
   - `SHIFT_CLASH`: two different shifts on one day (D2);
   - `WEEKLY_OFF_MISSING`: fewer weekly offs than owed (D6, hard);
   - `TOO_MANY_CONSECUTIVE_DAYS`: more days worked in a row than the company limit (hard, E9).
     `restChecks` ([185-205](../src/lib/scheduler/employeeChecks.ts#L185-L205)) reports one error per
     stretch, with the dates and any days counted from the end of last month;
   - `PREFERENCE_VIOLATED`: works their preferred day off. This is a **warning** that says why
     (`whyNotOff`, [115-131](../src/lib/scheduler/employeeChecks.ts#L115-L131)). If the brand-processes
     they work that day have nobody to spare, it names client coverage ("…needs 2 people that day
     (client coverage takes priority)", `whyWorking`,
     [74-89](../src/lib/scheduler/employeeChecks.ts#L74-L89)). Otherwise, if giving them the day would
     leave a stretch over the limit (`limitBlocksPreferredDay`, [95-110](../src/lib/scheduler/employeeChecks.ts#L95-L110)), it says so. That's D7.
6. **Sort** ([199-212](../src/lib/scheduler/validate.ts#L199-L212)): by date, errors before
   warnings, then type and ids, so the list is always in the same order.

### 4.11 Suggesting cover: [suggestBackup.ts](../src/lib/scheduler/suggestBackup.ts)

For each gap, `suggestCover` ([59-111](../src/lib/scheduler/suggestBackup.ts#L59-L111)) looks at
every employee and keeps only people who could take it **without breaking another hard rule**: on
duty that day, not already on it, capacity left, same shift, and not in a week where the holiday
must stay off (lines 71-85).

Then `fit` ([24-57](../src/lib/scheduler/suggestBackup.ts#L24-L57)) ranks them by how natural a
choice they are:

| Tier | Who                                                                 |
| ---- | ------------------------------------------------------------------- |
| 0    | A listed backup for this brand-process                              |
| 1    | A floater in the same pod                                           |
| 2    | The pod's lead                                                      |
| 3    | Someone handling the same process for another brand in the same pod |
| 4    | The same, but in another pod                                        |
| 5    | A floater in another pod                                            |

Ties go to whoever isn't working a holiday, then whoever is least busy. At most 5 are suggested.
This is **F1**: "help the manager find a possible resolution". The manager clicks one; nothing is
applied automatically.

### 4.11b Fixing "too many days in a row": [suggestDayOff.ts](../src/lib/scheduler/suggestDayOff.ts)

A coverage gap's fix is "someone covers it" (4.11). A rest-rule error (`TOO_MANY_CONSECUTIVE_DAYS`
or `WEEKLY_OFF_MISSING`) is about one person, so its fix is "give them a day off, and let someone
else do their work that day". `suggestDayOff`
([38-72](../src/lib/scheduler/suggestDayOff.ts#L38-L72)) finds those days:

1. **Which days could help** (`candidateDays`, [75-98](../src/lib/scheduler/suggestDayOff.ts#L75-L98)):
   the working days of the stretch that is too long (or of the week missing its off).
2. **Try each day on a copy** (`tryDayOff`, [104-139](../src/lib/scheduler/suggestDayOff.ts#L104-L139)):
   the person is set to a weekly off; for each brand-process they covered that still needs someone,
   the best person from `suggestCover` (4.11) takes it, worked out on the copy so earlier picks count
   against capacity. If one has nobody, that day is dropped.
3. **Prove it with the real checker**: the whole changed copy is run through `validateRoster`. A day
   is kept only if the error is gone **and no new error appears**. So a "Give day off" button never
   swaps one problem for another.
4. The best 3 are kept: fewest people moved first, then the earliest day.

In the demo, Nikhil Verma works Sat 2 – Sat 9 Jan (8 days, limit 6). The engine offers Sun 3 Jan
(Farhan Qureshi, the listed backup, covers Copper Cookware · CS), Mon 4 or Tue 5 Jan (Divya Menon
takes Hearth Candles · CS, which has no listed backup). Why didn't the generator do this itself? It
only places the weekly offs a week owes: the 3-day stub week Fri 1 – Sun 3 Jan owes none
(ASSUMPTIONS E4), and in the week of 4–10 Jan Nikhil is the only person on Hearth Candles · CS
(Mon–Sat), so Sun 10 was the only day off that left no gap. An extra day off, or work for someone
not listed on a brand (decision D1), is the manager's call, so it is offered, not applied.

### 4.12 Small helpers

- [describe.ts](../src/lib/scheduler/describe.ts): shared wording ("Lumen Skincare · CS",
  "2 people", "A, B and C") so every message reads the same.
- [summary.ts](../src/lib/scheduler/summary.ts): the headline numbers. Coverage % is rounded
  **down** (line 26), so a month with even one gap never shows 100%. `diffConflicts` counts how many
  conflicts are new or resolved between two checks (used after every edit).
- [compOffs.ts](../src/lib/scheduler/compOffs.ts): who worked a public holiday on real work → earns
  a comp-off.

### 4.13 A worked example (F1: one-person brand, employee on leave)

Lumen Skincare's CS runs every day (`ALL_DAYS`), with Priya as the only primary and Arjun (the pod's
floater) and Meera (the pod lead) as backups
([demoData.ts:143-150](../src/server/seed/demoData.ts#L143-L150)). Priya has approved leave on
18–19 January.

1. `calendar.ts`: Lumen · CS needs 1 person on 18 Jan.
2. `availability.ts`: Priya → 18 Jan → LEAVE.
3. `weeklyOffs.ts`: when choosing that week's offs, being off on the 18th costs Arjun extra,
   because Lumen needs a backup that day (`backupNeeded`; it would be the much bigger `gap` cost if
   no other backup were on duty). So his off usually lands on a cheaper day.
4. `assignWork.ts`: pass 1, Priya can't work. Pass 2, backups are asked floaters first, so Arjun
   is tried first: if he's on duty, has capacity and works the same shift, he's assigned.
5. `validate.ts`: covered, so no error for that day. If no backup had been free, there would be an
   `OFF_OR_LEAVE_ON_REQUIRED_DAY` error: "Lumen Skincare · CS needs 1 person on Mon 18 Jan, but
   nobody is covering it. Priya Sharma is on leave. Could cover: …".

---

## 5. Services: connecting the database and the engine

Folder: [`src/server/services/`](../src/server/services). A service runs the steps in order:
**load → engine → save**. No scheduling rules live here.

### 5.1 [rosterService.ts](../src/server/services/rosterService.ts): Generate, Validate, Publish

- `generateMonth` ([40-54](../src/server/services/rosterService.ts#L40-L54)): explained in §1.
  `wasPublished` tells the UI to say "it's a draft again".
- `checkStoredRoster` ([64-78](../src/server/services/rosterService.ts#L64-L78)): load the saved
  roster and re-check it against **today's** data (leave may have been added since).
- `validateMonth` ([81-90](../src/server/services/rosterService.ts#L81-L90)): re-check, save the
  conflicts, and report "3 new, 1 resolved since the last check".
- `publishMonth` ([93-109](../src/server/services/rosterService.ts#L93-L109)): if there are errors and
  the manager hasn't confirmed, return `needs_confirmation` instead of publishing (line 101). **The
  system never silently publishes an invalid roster.** Then credit holiday comp-offs and publish.
  The comp-offs come from the reconciled roster (`reconcileRoster`), so someone whose leave for a
  holiday was approved after generation doesn't earn one.
- `RosterActionError` (line 37): an error whose message is safe to show the manager, e.g. "There
  is no roster for February 2027 yet. Generate it first."

### 5.2 [editService.ts](../src/server/services/editService.ts): manual changes (E7, R7, F1)

Every change goes through `applyChanges` ([156-225](../src/server/services/editService.ts#L156-L225)):

1. load the roster, the month and the saved entries, and validate **before** the change
   (lines 161-168);
2. ask the caller which cells change (line 169): one for a cell edit or "Assign", several for "Give
   day off";
3. check every changed cell: the date is in the month, the person is active, only active
   brand-processes are kept (a hand-made request can't save made-up ids), and it is marked
   `isManualOverride: true` (lines 171-187). Setting someone to **work** on a day they have approved
   leave, a comp-off or an unavailable day is refused with a clear message (`assertNotAway`,
   [143](../src/server/services/editService.ts#L143)), instead of being saved and then silently
   ignored;
4. save each cell with the conflicts of the roster as it stands after it, in **one transaction per
   cell**, passing the roster `version` the page was drawn from; each save returns the next version
   for the following one. If someone else changed the roster meanwhile, nothing is saved and the
   manager is told to reload (lines 189-212, `StaleRosterError`);
5. return the difference: how many conflicts it fixed, how many it created, and the first 3 new
   messages (lines 214-224), so the manager sees the impact.

- `editCell` ([48-58](../src/server/services/editService.ts#L48-L58)): set one person's day.
- `assignCover` ([61-83](../src/server/services/editService.ts#L61-L83)): "Apply suggestion". It
  re-checks that the gap is still open and the person is still a valid suggestion (the page could
  be out of date if someone added a leave in the meantime).
- `giveDayOff` ([90-112](../src/server/services/editService.ts#L90-L112)): the fix for "too many
  days in a row". It works the options out again from today's data (4.11b), so a stale page can't
  apply one that no longer holds, then saves the **covers first and the day off last**: if saving
  ever stopped half way, the roster would only have extra cover, never a new gap.

### 5.3 [overviewService.ts](../src/server/services/overviewService.ts): the Overview page

`getMonthOverview` ([87-122](../src/server/services/overviewService.ts#L87-L122)) counts the team,
loads the roster and **re-validates it live** on every page load. That's why a newly added leave
appears on the Overview immediately, without pressing anything (R8, F3). `describeConflicts`
([125-177](../src/server/services/overviewService.ts#L125-L177)) swaps ids for names, so the page
needs no lookups of its own, and adds **how to fix** each conflict from
[lib/roster/conflictGuide.ts](../src/lib/roster/conflictGuide.ts) (pure, unit-tested): one sentence
of advice and links to the exact page where it is fixed, e.g. "See Quill Stationery on this day"
(the brand's roster with that day highlighted), "See Sneha Iyer's time off" (the Leaves page,
already searched for Sneha), "Add a permanent backup for Inkwell Books" (Coverage rules, searched for
the brand) or "Change the days-in-a-row limit".

`findDaysOff` ([184-227](../src/server/services/overviewService.ts#L184-L227)) answers "Fix it:
choose a day off" **only when the manager opens it**. Each option re-runs the full checker, which
takes about 0.1 s for one error; doing it for every error on every page load would take 17 s if the
limit were lowered to 2 (141 such errors in the demo month). It also groups the cover by person
("Divya Menon covers Hearth Candles · CS and Copper Cookware · CS").

### 5.3b [aiService.ts](../src/server/services/aiService.ts): AI suggestion (optional, Groq)

The "AI suggestion" button (7.7) sends only the conflict's `key`; the server action adds the
visitor's IP address (only to count their requests, never stored). `suggestWithAi` first checks the
visitor hasn't asked more than 20 times this minute (before any database work), then re-checks the
month with `getMonthOverview`, finds that conflict (or says "it has changed or is fixed"), and:

1. returns the answer it already has for that conflict, if any (a cache in memory, so a second click
   costs no AI call);
2. checks the limits on real AI calls ([lib/rateLimit.ts](../src/lib/rateLimit.ts)): 5 a minute
   per visitor, so one busy visitor can't block the others, and 20 a minute for the whole site, to
   protect Groq's free quota (both per server instance, kept in memory);
3. builds the prompt with [lib/ai/explainConflict.ts](../src/lib/ai/explainConflict.ts) (pure,
   tested): instructions ("use only the facts given, recommend one of the options, plain text") and
   the conflict's facts, each field capped, at most 5 cover options;
4. calls Groq through [server/ai/groq.ts](../src/server/ai/groq.ts): plain `fetch` to its
   OpenAI-compatible endpoint with the server-only `GROQ_API_KEY`, a 12-second timeout per try,
   **one automatic retry** after a passing failure (timeout, no connection, Groq server error; never
   after a quota refusal), a switch to another model if Groq has retired the one asked for, and a
   friendly sentence for every failure (no key, quota used up, no answer).

Why this shape: the AI sees only facts the server looked up itself (nothing a user typed), it can't
change anything, and the engine stays the only thing that decides the roster (CLAUDE.md §4).

### 5.4 [rosterViewService.ts](../src/server/services/rosterViewService.ts): the roster views

`loadRosterMonth` ([28-61](../src/server/services/rosterViewService.ts#L28-L61)): one batched load
for all five views, also re-validated live. The grid shows `reconcileRoster(input, saved)`, the
roster as the checker judges it: a leave approved after generation shows as Leave at once, without
changing the saved cells. The CSV export uses the same loader. "Today" is worked out in India's time
zone (line 17) so the right column is highlighted.

### 5.5 [adminService.ts](../src/server/services/adminService.ts): management pages and reset

- `saveEntity` / `deleteEntity` ([34-60](../src/server/services/adminService.ts#L34-L60)): save or
  remove a row. The roster isn't regenerated; the views re-check it live, so the impact shows at
  once.
- Comp-offs ([66-103](../src/server/services/adminService.ts#L66-L103)): setting a comp-off's "use on"
  date creates (or moves, or removes) a matching approved comp-off leave, so the engine treats it
  like any other absence.
- `resetDemoData` ([106-110](../src/server/services/adminService.ts#L106-L110)): calls the SQL reset
  function with the seed, then generates January 2027.

---

### 5.6 [activityService.ts](../src/server/services/activityService.ts): the notification history

- `recordActivity(input)`: the actions pass ids; the service looks up names ("Priya Sharma",
  "Inkwell Books · CS"), turns the event into text with the pure function `describeActivity`
  ([lib/activity.ts](../src/lib/activity.ts), unit-tested), and saves it. It **never throws**: if
  saving a notification fails, the manager's action still succeeds (the error is only logged).
- `getNotifications()`: the newest 30 entries and the unread count, for the bell.
- The database code ([db/activity.ts](../src/server/db/activity.ts)) keeps only the newest 200
  entries, so the table never grows without limit.

## 6. The bridge: server actions, Zod and the CSV route

### 6.1 Roster actions: [features/roster/actions.ts](../src/features/roster/actions.ts)

The file starts with `"use server"`: these functions run on the server, but the browser can call
them. **Treat them like public API endpoints**: anyone could call them with anything.

Each action follows the same three steps (e.g. `editCellAction`,
[108-127](../src/features/roster/actions.ts#L108-L127)):

1. **Check the input** with a Zod schema (`safeParse` never throws; it returns success or the
   error).
2. **Call the service** inside `run()`, then **record it** for the notification bell with
   `recordActivity` (see 5.6).
3. **Return a plain result**: `{ ok: true, data }` or `{ ok: false, error: "friendly text" }`.

`run()` ([38-55](../src/features/roster/actions.ts#L38-L55)) is shared: on success it calls
`revalidatePath("/", "layout")`, which tells Next.js to refresh every page (they all show the
roster). On failure it logs the real error on the server and shows the manager a friendly one.
`giveDayOffAction` ([144-154](../src/features/roster/actions.ts#L144-L154)) is recorded in the bell
like a cell edit. `findDaysOffAction` ([158-164](../src/features/roster/actions.ts#L158-L164)) only
reads, so it passes `refresh = false`: nothing changed, so no page needs refreshing.

### 6.2 Roster input rules: [features/roster/schema.ts](../src/features/roster/schema.ts)

- `monthSchema`: must look like `2027-01`.
- `cellEditSchema` ([30-39](../src/features/roster/schema.ts#L30-L39)): a valid employee UUID, a real
  date, an allowed status, at most 20 brand-processes, and the date must be inside the month
  (`.refine`).
- `assignCoverSchema`: the same idea for "Apply suggestion".
- `dayOffSchema` and `findDaysOffSchema` ([53-70](../src/features/roster/schema.ts#L53-L70)): "Give
  day off" and "choose a day off"; the error type must be one of the two rest-rule errors.

### 6.3 Management actions: [features/admin/actions.ts](../src/features/admin/actions.ts)

**One** set of actions serves every management page. Each page binds which entity it is, e.g.
`saveEntityAction.bind(null, "holidays", null)`. `saveEntityAction`
([54-85](../src/features/admin/actions.ts#L54-L85)):

1. checks the entity name and row id are valid;
2. reads the form ([fields.ts `readForm`](../src/features/admin/fields.ts#L207-L242)) and checks it
   with that entity's Zod schema;
3. saves through the service and answers "Saved. The roster has been re-checked."

### 6.4 Form fields and rules: [fields.ts](../src/features/admin/fields.ts) and [schemas.ts](../src/features/admin/schemas.ts)

- `ENTITY_FIELDS` ([fields.ts:28-187](../src/features/admin/fields.ts#L28-L187)) lists every form's
  fields: name, label, kind (text, number, select, weekdays…), limits. The same list draws the form
  in the browser **and** reads the submitted data on the server. Adding a column to a form = adding
  one line here (S4).
- `ENTITY_SCHEMAS` ([schemas.ts:22-100](../src/features/admin/schemas.ts#L22-L100)) holds the Zod
  rules, with messages written for the manager: "The leave ends before it starts.", "A custom
  calendar needs at least one operating day.", "A comp-off can only be used after the day it was
  earned."

### 6.5 CSV export: [app/api/roster-csv/route.ts](../src/app/api/roster-csv/route.ts)

A classic HTTP endpoint (`GET`), because a file download needs one. It loads the month, turns it
into CSV with [csv.ts](../src/lib/roster/csv.ts), and sends it with a "download this file" header.
`csvField` ([csv.ts:10-13](../src/lib/roster/csv.ts#L10-L13)) quotes every value and puts `'` in
front of anything starting with `=`, `+`, `-` or `@`, so a name can't run as a formula when the
file is opened in Excel (CSV injection).

---

## 7. The frontend: what the manager sees

### 7.1 The frame: layouts, header, sidebar

- [app/layout.tsx](../src/app/layout.tsx): the `<html>` and `<body>` of every page, fonts, the
  dark-mode provider, tooltips and the toast area.
- [app/(dashboard)/layout.tsx](../src/app/%28dashboard%29/layout.tsx): wraps every page in the
  Sidebar and Header. The folder name in brackets, `(dashboard)`, groups pages **without** adding
  `/dashboard` to the URL.
- [Header.tsx](../src/components/layout/Header.tsx): mobile menu, month picker, the three roster
  buttons, theme toggle. The parts that read the URL sit inside `<Suspense>`.
- [Sidebar.tsx](../src/components/layout/Sidebar.tsx) + [nav.ts](../src/components/layout/nav.ts):
  the links come from one list (`NAV_SECTIONS`), shared with the mobile menu, so the two never
  differ.

### 7.2 The month lives in the URL: [MonthPicker.tsx](../src/components/layout/MonthPicker.tsx)

The selected month is stored as `?month=2027-01` in the URL, not in React state
([comment, lines 13-16](../src/components/layout/MonthPicker.tsx#L13-L16)). Why: server components
can read the URL, every page agrees on the month, and a copied link opens the same month.
`go()` ([23-29](../src/components/layout/MonthPicker.tsx#L23-L29)) changes only `month` in the URL.
[month.ts `parseMonth`](../src/lib/month.ts) makes a bad value fall back to the demo month.

### 7.3 Generate · Validate · Publish: [RosterActions.tsx](../src/components/layout/RosterActions.tsx)

A client component (it needs clicks).

- `useTransition` ([42](../src/components/layout/RosterActions.tsx#L42)) gives `isPending`, used to
  disable all three buttons while one runs, so nobody double-clicks.
- `start()` ([46-53](../src/components/layout/RosterActions.tsx#L46-L53)) remembers which button
  is running, so only that one shows a spinner.
- `publish(false)` first. If the server answers `needs_confirmation`, a dialog opens
  ([102-105](../src/components/layout/RosterActions.tsx#L102-L105)): "Publish with 5 open errors?" with
  **Review first** or **Publish anyway**, which calls `publish(true)`
  ([177-200](../src/components/layout/RosterActions.tsx#L177-L200)). The server checks this too,
  so it can't be skipped.
- Each button has a hover tip (`tip`) saying what it does and changes, e.g. Validate: "Nobody is
  moved."
- Results show as toasts, worded by [rosterActionText.ts](../src/components/layout/rosterActionText.ts).
  Each toast also says what to do next (Generate: "Saved as a draft. Fix the red errors, then
  Publish"; Publish: comp-offs credited, and "Nothing is emailed: share it with Export CSV").

### 7.3b Notification bell: [NotificationBell.tsx](../src/components/layout/NotificationBell.tsx) and [NotificationMenu.tsx](../src/components/layout/NotificationMenu.tsx)

- `NotificationBell` is a **server** component in the header. It calls `connection()` so it is
  read at request time (it reads no URL, so Next.js would otherwise try to build it ahead of
  time), loads the list, and passes it to `NotificationMenu`.
- `NotificationMenu` is a **client** component: the bell with a purple unread badge, and a
  dropdown listing each entry (icon by kind, colour by tone, time in India time). An entry with a
  month links to that month's Overview.
- **Marking read** is the manager's choice; opening the list alone changes nothing. Each unread
  entry has a dot and a **✓** button (marks that one read); opening an entry marks it read too;
  **Mark all read** in the header clears them all. Each calls `markNotificationsReadAction(id)`
  ([features/activity/actions.ts](../src/features/activity/actions.ts)), with `null` meaning
  "all"; Zod checks the id first. The change shows at once through React's `useOptimistic`
  (`markReadLocally` in [lib/activity.ts](../src/lib/activity.ts), unit-tested) while the server
  saves it, and snaps back with an error message if saving fails. The ✓ and Mark all read are
  menu items, so the arrow keys reach them, and they keep the list open.
- Every action already calls `revalidatePath`, so after Generate, an edit or a new leave the bell
  refreshes by itself. On phones the header is full, so the dark-mode button moves into the
  slide-out menu.

### 7.4 Overview page

[page.tsx](../src/app/%28dashboard%29/page.tsx) → `<Suspense fallback={<OverviewSkeleton />}>` →
[OverviewContent.tsx](../src/components/overview/OverviewContent.tsx#L19-L50), a server component
that reads the month, calls `getMonthOverview`, then shows:

- [HowItWorks](../src/components/overview/HowItWorks.tsx): the 4 steps (set up, Generate, fix red
  errors, Publish) in plain words, shown before any data loads, with a "New here? Take the 5-minute
  tour" link to the Guide page (7.4b);
- [StatCards](../src/components/overview/StatCards.tsx): employees, brands, coverage %, errors and
  warnings;
- [RosterStatusBanner](../src/components/overview/RosterStatusBanner.tsx): draft or published, what
  that means (draft = not final; published = official, nothing emailed), and what changed since the
  last check;
- [ConflictPanel](../src/components/roster/ConflictPanel.tsx): see 7.6;
- [WorkloadCard](../src/components/overview/WorkloadCard.tsx): **Fair share of work**: the spread of
  work days and backup call-ins in one line, and a folded table of each person's days (worked,
  weekly offs, away, holidays off and worked, backup days, longest run; a run over the limit is
  red). The numbers come from the pure
  [workload.ts](../src/lib/scheduler/workload.ts), called by `getMonthOverview`;
- or, with no roster yet, an [EmptyState](../src/components/layout/EmptyState.tsx) telling you to
  press Generate.

### 7.4b Guide page: [guide/page.tsx](../src/app/%28dashboard%29/guide/page.tsx)

A page for anyone seeing the app for the first time (a reviewer, a new manager, or you in the demo
video), reached from the sidebar and from the Overview:

- [GuideBasics.tsx](../src/components/guide/GuideBasics.tsx): the idea in one picture (when clients
  need people → the engine ← when people can work), how the roster is made in 5 steps, what is
  automatic and what the manager decides, and a glossary of every word and symbol (cell codes and
  coverage symbols drawn with the grid's own colours). Text only, so it shows at once.
- [GuideRules.tsx](../src/components/guide/GuideRules.tsx): **The rules, precisely**: every rule
  that must hold and every preference, each with its exact value, the page where it is changed and
  what shows when it can't be met; then the cost ladder that decides which rule wins a clash.
- [GuideChanges.tsx](../src/components/guide/GuideChanges.tsx): **Sharing work fairly** (the five
  ways the engine spreads work) and **When something changes** (each change after generation, what
  the app does by itself, and what the manager does).
- [GuideTour.tsx](../src/components/guide/GuideTour.tsx): a 10-stop tour of the demo month, each
  with what to look for, the requirement IDs it answers, and a button to the exact page. Brand and
  person links are looked up by name in the database, so they still work after a reset.

### 7.5 The roster views and the grid

All five views share one path:

1. **Route files** like [roster/brands/[id]/page.tsx](../src/app/%28dashboard%29/roster/brands/%5Bid%5D/page.tsx)
   only say _which_ scope: `{ kind: "brand", id }`. `[id]` in a folder name means "this part of the
   URL is a variable".
2. [RosterPage.tsx](../src/components/roster/RosterPage.tsx): the frame, with a skeleton while
   loading.
3. [RosterViewContent.tsx](../src/components/roster/RosterViewContent.tsx#L28-L94): loads the month
   (`loadRosterMonth`), shows an empty state if there's no roster, otherwise builds the view and
   draws the CSV button, the colour key (Legend, right above the grid) and the grid. A fix link can
   add `?day=2027-01-06` (that day is highlighted) and `&edit=<employee id>` (that person's cell
   opens for editing); `focusFrom` ([131-139](../src/components/roster/RosterViewContent.tsx#L131-L139))
   ignores anything that isn't a real date in the month.
4. **Building the view** (pure functions, unit-tested):
   - [scope.ts `resolveScope`](../src/lib/roster/scope.ts#L23-L120) decides **who and what** the
     view shows. Company: everyone, grouped by pod. Pod: its team and its brands. Brand: its
     primaries and backups (and labels it "Single-resource" or "Multi-employee"). Process: every
     brand running it. Employee: one person and what they're assigned to.
   - [buildRosterView.ts](../src/lib/roster/buildRosterView.ts#L29-L137) turns that into rows and
     cells: the label in each cell (`W`, `Off`, `L`, `CO`, `H`, `NA`, or on a brand view the process
     code), a tooltip ("Priya · Mon 18 Jan: on leave"), and a red (error) or grey (note) ring if that person has
     an error or note that day. `coverageRows`
     ([139-166](../src/lib/roster/buildRosterView.ts#L139-L166)) builds one ✓ / ⚠ / ✕ row per
     brand-process.
5. **Drawing it**: [RosterGrid.tsx](../src/components/roster/RosterGrid.tsx), a server component.
   It's an HTML `<table>`. The name column and date row are `sticky`, so they stay visible while you
   scroll. Each cell's tooltip text sits in a `data-tip` attribute;
   [GridTooltip.tsx](../src/components/roster/GridTooltip.tsx) (one small client component for the
   whole grid) shows it the moment the pointer or keyboard reaches the cell. The browser's own
   `title` tooltip waited 1–2 seconds, and a page can't shorten that. Every cell is a `<button>` carrying `data-date`, `data-status`, `data-bps`
   ([165-182](../src/components/roster/RosterGrid.tsx#L165-L182)). Sundays, holidays and today are
   shaded (`dayShade`, [224-229](../src/components/roster/RosterGrid.tsx#L224-L229)); a highlighted
   day from a fix link is amber and wins over the others (`shade`, line 31).

### 7.6 Editing a cell (E7)

A neat trick that keeps the page fast:

- [GridEditor.tsx](../src/components/roster/GridEditor.tsx) is a **client** component wrapped around
  the **server-rendered** grid. Instead of giving 1,000 cells a click handler each, it puts **one**
  `onClick` on the wrapper ([79-86](../src/components/roster/GridEditor.tsx#L79-L86)). When you
  click, it finds which button was clicked (`closest("button[data-date]")`), reads the cell's
  `data-*` values, and opens a side panel. When the page was opened from a fix link, a `useEffect`
  ([66-77](../src/components/roster/GridEditor.tsx#L66-L77)) scrolls the highlighted day into the
  middle of the grid and, with `edit=`, opens that person's cell straight away.
- [CellEditForm.tsx](../src/components/roster/CellEditForm.tsx): pick a status, and for WORK tick
  which brand-processes to cover (assigned ones are listed; others under "Also cover…").
  **Save and re-check** calls `editCellAction`
  ([58-70](../src/components/roster/CellEditForm.tsx#L58-L70)).
- [impactText.ts](../src/components/roster/impactText.ts) shows the result: what it fixed, what it
  broke, and the first new problems in words (R7).

### 7.7 Conflicts and how to fix them (D7, D8, F1)

[ConflictPanel.tsx](../src/components/roster/ConflictPanel.tsx):

- The card's description explains the colours: red errors = a client isn't covered or a hard rule
  is broken; grey notes (severity "warning" in the engine) = an employee's wish wasn't met, the
  roster is still valid. Only red is an alarm.
- Errors are always shown; warnings are folded inside a `<details>`
  ([60-76](../src/components/roster/ConflictPanel.tsx#L60-L76)) with the note "for information; the
  roster is still valid". That's the hard-vs-soft distinction (D7) made visible.
- Conflicts are grouped by day ([91-93](../src/components/roster/ConflictPanel.tsx#L91-L93)).

Each conflict is a [ConflictItem.tsx](../src/components/roster/ConflictItem.tsx): what is wrong, then
a **How to fix** box, so no error is a dead end:

- A gap with no candidates gets a red **Needs decision** badge (line 25): "clearly flagged for the
  manager" (D8).
- A gap with candidates gets "Fix it: choose who covers", listing each person, the reason
  ("Floater in the same pod") and spare capacity (`CoverOptions`,
  [97-126](../src/components/roster/ConflictItem.tsx#L97-L126)).
  [AssignCoverButton.tsx](../src/components/roster/AssignCoverButton.tsx) calls `assignCoverAction`,
  then shows the impact. One click, but the manager chose who.
- "Too many days in a row" gets "Fix it: choose a day off for …":
  [DayOffFinder.tsx](../src/components/roster/DayOffFinder.tsx) asks the server for the options the
  first time it is opened (5.3), and [GiveDayOffButton.tsx](../src/components/roster/GiveDayOffButton.tsx)
  applies one.
- **AI suggestion** ([AiSuggestion.tsx](../src/components/roster/AiSuggestion.tsx)): asks the
  server (5.3b) when pressed and shows the answer in a box labelled "AI suggestion", with a line
  saying it was written by AI and can be wrong. Plain text only (React escapes it).
- Below them, the links from `conflictGuide` (5.3) to the page where the fix is done.
- [SeverityBadge.tsx](../src/components/roster/SeverityBadge.tsx) always pairs the colour with an
  icon and a word, so colour-blind users can tell them apart.

### 7.8 Management pages (A5, S4)

One set of generic pieces serves every entity, so adding a new kind of record needs very little new
code:

- Route files like [employees/page.tsx](../src/app/%28dashboard%29/employees/page.tsx) set the title
  and render a section. The Holidays and Leaves pages also pass an `intro`:
  [DaysOffGuide.tsx](../src/components/admin/DaysOffGuide.tsx), a plain-text box that says which
  kind of day off to use (weekly off is automatic, a public holiday is company-wide, a leave is for
  one person) and where each is entered.
- `sections/` ([TeamSections](../src/components/admin/sections/TeamSections.tsx),
  [RuleSections](../src/components/admin/sections/RuleSections.tsx),
  [TimeOffSections](../src/components/admin/sections/TimeOffSections.tsx)) load the rows and say
  which **columns** to show, the **default values** for "Add" (e.g. a new employee gets 1
  weekly off and capacity 4, [TeamSections.tsx:37-43](../src/components/admin/sections/TeamSections.tsx#L37-L43)),
  and the **filters** above the table (employees by pod and role,
  [TeamSections.tsx:33-36](../src/components/admin/sections/TeamSections.tsx#L33-L36)).
- [AdminSection.tsx](../src/components/admin/AdminSection.tsx#L40-L143) draws the table with
  **Add**, **Edit** and **Remove**. It binds the entity and row id into the server action
  (`saveEntityAction.bind(null, entity, row.id)`, line 128).
- **Search and filters** (a search box and "All pods ▾" above every table).
  [lib/tableFilter.ts](../src/lib/tableFilter.ts) is the pure, unit-tested logic: each dropdown's
  choices come from the table's own rows (so a choice never shows an empty table), a row is shown
  when it matches every dropdown, and `matchesSearch` finds every typed word in any order, ignoring
  case and accents. The search reads what the manager **sees** in the row (names, not ids):
  AdminSection takes each cell's text with [lib/nodeText.ts](../src/lib/nodeText.ts). AdminSection
  works the choices and texts out on the server, and
  [FilteredTable.tsx](../src/components/admin/FilteredTable.tsx) (in the browser) shows the
  matching rows at once, with "Showing 8 of 32" and **Clear**. A link can fill the search box in
  advance with `?q=` (the Overview's "Add a permanent backup for Inkwell Books" does). Nothing is reloaded and nothing is
  saved: it only hides rows. Every dropdown list opens the same way
  ([layout/listBelow.ts](../src/components/layout/listBelow.ts)): below its box, the same width.
- [EntitySheet.tsx](../src/components/admin/EntitySheet.tsx) opens the form in a side panel.
- [EntityForm.tsx](../src/components/admin/EntityForm.tsx) draws any form from its field list.
  It submits with `onSubmit` rather than `<form action>`
  ([46-52](../src/components/admin/EntityForm.tsx#L46-L52)), because React 19 clears a form after a
  form action, which would wipe what the manager typed when the server rejects it. Errors from the
  server appear in a red box with `role="alert"` so screen readers announce them.
- [DeleteButton.tsx](../src/components/admin/DeleteButton.tsx) asks "Are you sure?" first.
- [ResetDemoButton.tsx](../src/components/admin/ResetDemoButton.tsx) restores the sample data: the
  app is a public demo with no login.

### 7.9 Styling

- Tailwind classes (`flex`, `gap-2`, `rounded-xl`…) are written straight on the elements.
- [globals.css](../src/app/globals.css) holds the colour theme (light and dark).
- [statusStyles.ts](../src/components/roster/statusStyles.ts) maps each status to its colour: WORK
  green, LEAVE amber, and so on.
- [components/ui/](../src/components/ui) are shadcn components (button, card, dialog…), copied in
  by the shadcn tool rather than written by hand.

---

## 8. Demo data

- [demoData.ts](../src/server/seed/demoData.ts) is written like a staffing spreadsheet: pods,
  32 employees (`agent("priya", "Priya Sharma", "alpha", ["SUN"])` = key, name, pod, preferred off
  day) and 20 brands, each listing its processes, calendar rule, primaries and backups. Comments
  mark the demo cases: Brand A for F2, Lumen Skincare for F1, Nisha's Saturday preference for D7,
  Sneha covering two brands for D5.
- [buildSeed.ts](../src/server/seed/buildSeed.ts) turns that into database rows. Ids are fixed and
  readable, e.g. employee #3 = `00000000-0000-4000-8002-000000000003`
  ([35-56](../src/server/seed/buildSeed.ts#L35-L56)), so a reset always gives the same ids and links
  keep working. `lookup` ([59-69](../src/server/seed/buildSeed.ts#L59-L69)) fails loudly on a
  typo such as an unknown employee key.
- [scripts/seed.ts](../scripts/seed.ts) loads it from your machine (`npm run db:seed`); the
  **Reset demo data** button does the same from the app.

---

## 9. Tests

**Unit tests (Vitest)**, run with `npm test`. There are 202 of them, and they finish in about a
second, because the engine is pure.

| File                                                                                                                                                                                                                                                                       | What it proves                                                                               |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| [calendar.test.ts](../src/lib/scheduler/__tests__/calendar.test.ts)                                                                                                                                                                                                        | Each calendar rule (B1–B3), custom days, day-specific staff (B5)                             |
| [availability.test.ts](../src/lib/scheduler/__tests__/availability.test.ts)                                                                                                                                                                                                | Only approved leave counts; leaves across months                                             |
| [generate.test.ts](../src/lib/scheduler/__tests__/generate.test.ts)                                                                                                                                                                                                        | F1, F2, weekly offs, preference vs coverage (D7), capacity, determinism, the real demo month |
| [validate.test.ts](../src/lib/scheduler/__tests__/validate.test.ts)                                                                                                                                                                                                        | Every conflict type, suggestions, late leave                                                 |
| [suggestDayOff.test.ts](../src/lib/scheduler/__tests__/suggestDayOff.test.ts)                                                                                                                                                                                              | Every "Give day off" option clears the error and adds none (checked by the validator)        |
| [conflictGuide.test.ts](../src/lib/roster/conflictGuide.test.ts), [overviewService.test.ts](../src/server/services/overviewService.test.ts)                                                                                                                                | Every conflict has advice and links to the right page; the day-off list on the demo month    |
| [summary.test.ts](../src/lib/scheduler/__tests__/summary.test.ts)                                                                                                                                                                                                          | Coverage % never shows 100% with a gap; new/resolved counts                                  |
| [buildRosterView.test.ts](../src/lib/roster/buildRosterView.test.ts)                                                                                                                                                                                                       | The five views and the CSV                                                                   |
| [buildSeed.test.ts](../src/server/seed/buildSeed.test.ts)                                                                                                                                                                                                                  | The demo data still matches the brief (30+ people, 80/20 split…)                             |
| [toSchedulerInput.test.ts](../src/server/db/toSchedulerInput.test.ts), [fetchAll.test.ts](../src/server/db/fetchAll.test.ts), [admin.test.ts](../src/features/admin/admin.test.ts), [month.test.ts](../src/lib/month.test.ts), [labels.test.ts](../src/lib/labels.test.ts) | Converters, paging, form reading and validation, helpers                                     |

[fixtures.ts](../src/lib/scheduler/__tests__/fixtures.ts) builds small test teams where each test
states only what matters to it.

**Browser tests (Playwright)**, run with `npm run test:e2e`. A real Chromium clicks through the
real app and database: [manager-flow.spec.ts](../e2e/manager-flow.spec.ts) (generate → fix a gap →
edit a cell → late leave → publish), [fix-everything.spec.ts](../e2e/fix-everything.spec.ts) (follow
each error's links, fix all 6 errors from the Overview, publish a clean roster, fix a late leave,
search, the Guide), [views.spec.ts](../e2e/views.spec.ts) (every view, CSV, dark mode),
[layout.spec.ts](../e2e/layout.spec.ts) (every page fits 360–1440 px). They reset the demo
before and after, so don't run them while a reviewer is using the site.

---

## 10. Ten questions you may be asked

1. **Why is the engine separate from the database?** So it's pure: testable in a second,
   deterministic, and the same `validateRoster` can check generated rosters, manual edits and late
   leave.
2. **How do you make it deterministic?** Every list is sorted by id before looping, ties are
   broken by date or id, and there's no randomness or clock in the engine. A test checks that
   shuffled input gives the same roster.
3. **Hard vs soft rules?** Hard rules (coverage, leave, weekly-off count, capacity, shift) give
   `error`s. Preferences give `warning`s. Weekly offs are chosen by cost, and a coverage gap costs
   100,000 against 500 for missing a preferred day, so coverage always wins.
4. **What if the only person on a brand is on leave?** Listed backups are assigned automatically.
   If none is free, the gap is an error naming who's away, with ranked suggestions; if nobody
   fits, it's flagged "Needs decision". Every error also says how to fix it and links to the page
   where that is done; a "too many days in a row" error offers days off with cover, each proven by
   the validator to fix it without a new error.
5. **Why not auto-assign anyone free?** Putting someone on a brand they don't know is a business
   decision. The engine suggests; the manager decides with one click.
6. **What happens when a leave is added after generation?** Every page re-validates the saved
   roster live. `reconcile` treats the person as away, the gap appears straight away with
   suggestions, and the roster isn't rebuilt by hand.
7. **How is the secret key protected?** It's only in Vercel's env vars and a git-ignored
   `.env.local`; only `server-only` files read it; RLS blocks the public key.
8. **What if the team doubles?** One month = 11 reads regardless of size; the engine's work is
   days × brand-processes × assignees; a 64-person, 73-brand-process month takes about 65 ms.
9. **Why save through SQL functions?** Each one is a transaction: a roster is never half-saved.
10. **Why is the month in the URL?** Server components can read it, links keep it, and every page
    agrees on it.
