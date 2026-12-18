# Assumptions

The brief (PDF §4) says not all information needed for a valid roster is provided, and asks us
to make reasonable assumptions, document them, and make them configurable. This file lists
every assumption the app relies on, and where in the app each one can be changed.

Status legend: ✅ agreed. All assumptions below were agreed on 2026-12-16.

---

## 1. Time and calendar

| ID  | Assumption                                                                                                                                                 | Configurable?                     |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| T1  | Rosters are planned **per calendar month** and **per day**. A roster entry says what an employee does on a whole day; there are no hourly slots.           | —                                 |
| T2  | All dates are calendar dates in India time (IST). Stored as Postgres `DATE` with no time zone, so a date never shifts by a day.                            | —                                 |
| T3  | A week runs **Monday → Sunday**. Weekly offs are counted per week.                                                                                         | —                                 |
| T4  | There is **one company-wide public-holiday list** (Indian holidays in the seed). Every brand-process applies or ignores it according to its calendar rule. | Yes: Holidays page                |
| T5  | Demo month is **January 2027**: 3 public holidays (1 Jan New Year, 14 Jan Makar Sankranti, 26 Jan Republic Day). The app works for any month.              | Yes: month picker + Holidays page |

## 2. Brand / process operating calendar (B1–B5, B7)

| ID  | Assumption                                                                                                                                                                                                                                                                                                                                                       | Configurable?                 |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| C1  | The operating calendar belongs to each **brand + process** pair, not to the brand, so CS and ACC of one brand can run on different days. A brand "operates" on a day if any of its processes does.                                                                                                                                                               | Yes: Rules page               |
| C2  | Calendar rules: `ALL_DAYS` (365-day, incl. Sundays + holidays) · `HOLIDAYS_OFF` (every day except public holidays) · `SUNDAYS_AND_HOLIDAYS_OFF` · `CUSTOM` (choose weekdays + whether holidays are off).                                                                                                                                                         | Yes: Rules page               |
| C3  | `min_staff` = how many **different employees** must be working on that brand-process that day. Default 1.                                                                                                                                                                                                                                                        | Yes: Rules page               |
| C4  | Minimum staff can be overridden **per weekday** (e.g. Saturdays need 2) and **per date** (e.g. sale day needs 3). A date override wins over a weekday override, which wins over the default. A date override applies **even on a day the calendar rule normally closes** (e.g. open on a holiday for a sale), and an override of `0` closes a normally-open day. | Yes: Rules page               |
| C5  | Every brand-process runs one **day shift (10:00–19:00)** by default. Each rule stores a shift so other shifts can be added. An employee given two different shifts on the same day is a `SHIFT_CLASH`.                                                                                                                                                           | Yes: Rules page (shift field) |

## 3. Employee working schedule (B6, B7)

| ID  | Assumption                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Configurable?                                                    |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| E1  | An employee's schedule is separate from any brand's calendar. Each employee has a **weekly-off entitlement** (default **1 day per week**) and **optional preferred off days** (e.g. Sunday).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Yes: Employees page                                              |
| E2  | The **number** of weekly offs is a **hard** rule (an employee is never rostered 7 days in a row by default). **Which day** it falls on is a **soft** preference.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Count yes; hardness: D3 (a)                                      |
| E3  | If none of an employee's brand-processes need coverage on some day (e.g. Sunday for a Mon–Sat brand), that day is their weekly off for that week. No extra weekday off is taken.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | —                                                                |
| E4  | Partial weeks at the start or end of a month get a weekly off only if **4 or more** of their days fall in that month. This stops a 1–3 day stub week from costing a whole off day.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | D4: ≥4-day rule                                                  |
| E5  | **Daily capacity**: an employee can cover at most `max_brand_processes_per_day` brand-processes per day (default **4**, so one person can handle CS+ACC for 2 small brands). Going over this is `OVER_CAPACITY` (error).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Yes: Employees page                                              |
| E6  | Employees on the same brand can have different preferred offs (B6). The engine also tries **not to give co-workers on the same brand-process the same off day** when that would push coverage below `min_staff`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | —                                                                |
| E7  | Weekly offs are still owed in a week with leave, and land on a day the employee isn't already away. If they're away the whole week, no off is given.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | —                                                                |
| E8  | A backup can be called in on a public holiday (and earns a comp-off), but never on their weekly off, leave or comp-off day, nor in a week they haven't had their weekly off: the holiday then stays off (E2).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | —                                                                |
| E9  | **Days in a row.** Weekly offs are counted per Monday–Sunday week, which alone allows 12 days straight (off on a Monday, then on the next week's Sunday). So nobody works more than **6 days in a row** (default). Going over is a `TOO_MANY_CONSECUTIVE_DAYS` **error**. Only working days count: a weekly off, leave, comp-off, unavailable day or public holiday ends a stretch. Days worked at the end of the **previous month** count (taken from that month's saved roster, last 14 days); with no earlier roster, the stretch is counted from the 1st. The generator avoids a long stretch when it can, even if that costs a preferred day, but never at the price of an uncovered day: coverage wins and the stretch is reported. | **Yes**: Coverage rules page, "Company working-time rule" (2–14) |

## 4. Roles, pods and assignments (A1–A5)

| ID  | Assumption                                                                                                                                                                                                                      | Configurable?                  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| R1  | Each employee belongs to **one pod**. Each brand belongs to **one pod**. Each pod has **one pod lead**, who is also an employee. Assignments across pods are allowed.                                                           | Yes: Pods / Employees / Brands |
| R2  | Roles: `agent` (regular), `pod_lead` (oversees the pod, has a lighter load and is a backup), `floater` (no primary brand; exists to cover gaps).                                                                                | Yes: Employees page            |
| R3  | An **assignment** links an employee to a brand-process as `primary` (normally does the work) or `backup` (pre-approved to cover). One employee can have many assignments (A4).                                                  | Yes: Assignments UI            |
| R4  | A "single-resource brand" is not a special type. It is just a brand where one employee is the primary on every process. The engine treats all brands the same way, so a brand can go from 1 to 3 employees with no code change. | —                              |
| R5  | When a single-resource employee works a day, they cover **all** of that brand's processes required that day. Each one counts toward that process's `min_staff` and toward the employee's daily capacity.                        | —                              |
| R6  | A process is a global catalogue entry (CS, ACC, RET, NDR + any custom code). A brand turns a process on by adding a brand-process rule.                                                                                         | Yes: Processes page            |

## 5. Leaves, comp-offs, holidays, availability (R3)

| ID  | Assumption                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Configurable?                        |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| L1  | Only **approved** leaves affect the roster. Pending and rejected leaves are stored and shown but ignored by the engine. Approving a pending leave triggers re-validation.                                                                                                                                                                                                                                                                                           | Yes: Leaves page                     |
| L2  | Leaves are **full days only** (no half days). Planned and sick leave are handled the same way: the employee is unavailable (hard).                                                                                                                                                                                                                                                                                                                                  | —                                    |
| L3  | **Ad-hoc unavailability** (training, internet outage, etc.) is a one-day "not available" mark with a note. The engine treats it like leave.                                                                                                                                                                                                                                                                                                                         | Yes: Availability UI                 |
| L4  | On a public holiday, an employee is `HOLIDAY` (off) unless one of their brand-processes is required that day (`ALL_DAYS` rule). Then they work.                                                                                                                                                                                                                                                                                                                     | Via calendar rules                   |
| L5  | Working on a public holiday **earns one comp-off**. A comp-off is used by choosing a date; this creates an approved `comp_off` leave (hard unavailability).                                                                                                                                                                                                                                                                                                         | D2 (a): auto-created at publish (W5) |
| L6  | Comp-offs **do not expire** in this version (expiry noted as a future improvement).                                                                                                                                                                                                                                                                                                                                                                                 | —                                    |
| L7  | **A leave cancelled after generation** (deleted, or no longer approved): the saved roster frees the person on those days at once, without regenerating. On a public holiday they are off for it; otherwise they show as working with nothing assigned ("•", free to cover), so Fix it can suggest them. Nothing is assigned automatically. If this makes a stretch too long, it is flagged with the Give day off fix. A Leave cell the manager set by hand is kept. | Yes: Leaves page                     |

## 6. Hard constraints vs soft preferences (D7)

**Hard** (breaking one is an `error`; the roster is not considered valid):

- Required coverage and `min_staff` for each brand-process on each required day
- Approved leave, approved comp-off, ad-hoc unavailability
- Weekly-off entitlement (count per week)
- No more than the company limit of days worked in a row (E9)
- Daily capacity and no shift clash

**Soft** (breaking one is a `warning`; the roster is still valid):

- Preferred weekly-off day
- Fair spread of weekly offs (e.g. not always giving the same person a Monday off)
- Using a backup instead of the primary assignee

**Priority rule:** required client coverage beats a preferred weekly-off day (PDF §3D). The engine
moves the off day elsewhere in the week and records a `PREFERENCE_VIOLATED` warning that explains why.

**Never silently invalid:** if a hard constraint cannot be met, the roster is still saved as a
**draft**, with an `error` conflict that says what is wrong, why, and which employees could fix it.
Publishing with open errors needs explicit confirmation.

**How conflicts are reported (Step 6):**

- Each coverage gap is reported **once**, typed by its cause. If an assigned person is away, it's
  `OFF_OR_LEAVE_ON_REQUIRED_DAY`. If nobody is covering and nobody is away, it's `NO_COVERAGE`. If
  some people are covering but not enough, it's `UNDER_MIN_STAFF`.
- `MULTI_BRAND_GAP` is an `error` when one absence leaves 2+ brands uncovered. It's a `warning`
  when only one of the affected brands has a gap (the others are covered by backups).
- `WEEKLY_OFF_MISSING` is an `error` (the count is a hard rule). It mostly appears after manual edits.
- `TOO_MANY_CONSECUTIVE_DAYS` is an `error` (E9): one per stretch over the limit, naming the person, the
  dates and how many days at the end of last month it counts. It has no brand-process, since the fix is
  a day off for that person. When the generator cannot avoid it without leaving a client uncovered, it
  keeps the coverage and reports the stretch.
- Approved leave or unavailability always wins over the saved roster. If leave is approved after
  generation, the person is treated as away and the gap appears straight away (F3).
- A brand-process paused or deleted after generation needs no cover. Saved cells that still list
  it are checked without it, so it never counts toward someone's daily limit or shifts. A cell
  edit saves only active brand-processes, and regenerating drops paused ones from manual edits.
- Suggested cover, best first: listed backup → same-pod floater → same-pod lead → someone doing
  the same process for another brand (same pod, then other pods) → other floaters. Candidates
  must be on duty (or on a public holiday, if they have had that week's weekly off), have spare
  capacity, and work the same shift, so applying one never breaks another hard rule. Up to 5 are
  shown. If there are none, the message says a manager decision is needed (D8). "Apply suggestion"
  re-checks all of this against the latest data before it saves.

## 7. Roster lifecycle and change handling (R7, R8, F1–F3)

| ID  | Assumption                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| W1  | One roster per month. Status: `draft` → `published`. Editing or **regenerating** a published roster moves it back to `draft` (the last published time is kept) until it is re-published.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| W2  | Manual cell edits are marked `is_manual_override`. **Regenerating keeps manual overrides** and fills in around them, so the manager's decisions are not lost (F3). Leave approved later for that day still wins.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| W3  | Any change (leave, availability, assignment, rule, cell edit) **re-runs validation** on the stored roster and shows new and resolved conflicts. Full regeneration is a separate, explicit action.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| W4  | **Publishing with open errors needs explicit confirmation** ("Publish anyway"). The roster is then marked _published with errors_, so nobody mistakes it for a clean roster. Warnings never block publishing.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| W5  | Holiday comp-offs (L5) are **credited when the roster is published**, not when a draft is generated, so experimenting with drafts never creates comp-offs. Re-publishing recalculates the roster's unused comp-offs; comp-offs already used or added by hand are kept. Leave approved after generation wins: no comp-off for a holiday the person is now on leave for.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| W6  | The Overview **re-checks the saved roster live on every load**, so a new leave or rule change shows up immediately. **Validate** saves that check and reports how many conflicts are new or resolved since the previous saved check.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| W7  | Management changes (employees, rules, leaves…) **never rewrite the roster by themselves**. They are re-checked live and shown as conflicts; the manager regenerates or edits when ready (human in control). The roster views and the CSV show approved absences at once (a leave approved after generation shows as Leave, not as work); the saved cells stay unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| W9  | **Fixing an error from the Overview** (Dev asked, 2026-12-18): every conflict says how to fix it and links to the page where that is done (the roster on that day, the person's leave, the brand's coverage rules, the company limit). For **too many days in a row** or **weekly off missing**, up to 3 days off are offered inside the stretch (or week), each with the people who take over the person's work that day (the same ranking as cover suggestions). An option is shown only if the full checker confirms it clears the error and creates no new one. Nothing is applied by itself: the manager presses _Give day off_. The day is saved as a weekly off (a manual edit, kept on regenerate). The cover cells are saved first and the day off last, each in its own transaction, so a failure half way leaves only extra cover, never a new gap. The options are worked out when the manager opens the list, not on every page load (with many such errors that would take seconds). | —   |
| W8  | **Notifications** (Dev asked, 2026-12-18): every manager action (generate, validate, publish, cell edit, assign cover, management change, reset) is recorded in an `activity_log` table and shown under the bell, with an unread count. The manager marks entries read (one by one, by opening them, or all at once); opening the list alone does not. There is one shared read state (one manager persona, P1). Only the newest 200 entries are kept. Nothing is emailed or pushed; reset demo data keeps the history.                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | —   |

## 8. Demo, access and scale

| ID  | Assumption                                                                                                                                                                                                   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| P1  | The public demo needs **no login** (one operations-manager persona). A **"Reset demo data"** button (Overview) restores the seed and regenerates January, so testers can't break it for each other for long. |
| P2  | Target scale: 30–100 employees and 20–60 brands, with generation finishing in under a second. Doubling the team must not need a design change.                                                               |
| P3  | The assessment PDF's CC address is cut off (`talent@datastraw`). We assume it is `talent@datastraw.in`.                                                                                                      |

---

## Decisions (agreed 2026-12-16, recommended options taken)

**D1 ✅ (a): Using backups during generation.** When a primary is off or on leave, should the engine fill the gap itself?

- **(a) Recommended:** auto-assign only employees with an explicit `backup` assignment to that
  brand-process, and log a warning. Anyone else (floaters, pod lead, same-process colleagues) is
  only _suggested_, and the gap stays an error until the manager applies a suggestion.
  This keeps the manager in control (F1 shows "flag + suggest a fix") but avoids a sea of red.
- (b) Auto-assign any eligible person (backup → same-pod floater → pod lead → same process elsewhere).
  Fewer errors, but the manager may not notice who was moved.
- (c) Never auto-assign. Every gap is an error with suggestions. Most transparent, but a lot of manual clicking.

**D2 ✅ (a): Holiday work and comp-offs.** When someone is rostered on a public holiday because their brand runs 365 days:

- **(a) Recommended:** automatically create an _earned_ comp-off record. The manager decides when it is used.
- (b) Only show a reminder. The manager creates the comp-off by hand.

**D3 ✅ (a): Weekly off for the sole employee of a 365-day brand.** The brand needs someone every day, but the employee needs an off day.

- **(a) Recommended:** the weekly off stays hard. The engine puts it on the brand's lowest-demand day and
  covers that day with a backup (see D1). With no backup, it shows a clear `NO_COVERAGE` error and suggestions.
- (b) Let the employee work all 7 days and earn a comp-off instead (weekly off becomes soft for them).

**D4 ✅ (≥4 days): Partial weeks at month edges.** Give a weekly off when ≥4 days of the week are in the month (recommended),
or always give one, or never.

**D5 ✅ (agreed 2026-12-18): Limit on days in a row (E9).**

- **Severity: error** (not a note), because a roster that has someone working 12 days straight is not a
  valid roster. Default limit **6**.
- **A company-wide setting**, editable in the app (Coverage rules page), not a constant in code. Stored in
  the one-row `company_settings` table; "Reset demo data" puts it back to 6.
- **Days carried over from last month** come from that month's roster if one exists (the last 14 days are
  looked at, so a longer stretch is cut off there). With none, the count starts at the 1st.
- **Consequence for preferences:** with one off per Monday–Sunday week and a cap of 6, a person's off weekday
  can only move earlier from one week to the next, so a preferred day such as Sunday often cannot be kept from
  the 1st of a month. Those are notes (`PREFERENCE_VIOLATED`) that say the limit is the reason.
- **Concurrent edits:** every roster page carries the roster's version, and the server refuses an edit made
  from an older page (the manager reloads). Saving an edit is one database transaction.
- **Login:** not built (public demo, P1). Planned design in the README: Supabase Auth, manager and pod-lead
  roles, a role check at the top of every server action.

---

## 9. Sample data (demo month January 2027)

Source: `src/server/seed/demoData.ts`, a readable staffing sheet. Loaded with `npm run db:seed`;
it replaces everything, in one transaction. Tests in `buildSeed.test.ts` check it against the brief.

- **32 employees**: 4 pod leads, 4 floaters, 14 agents on one-person brands (Sneha Iyer and
  Nikhil Verma cover two brands each), and 10 agents on the four shared brands.
- **4 pods** (Alpha, Beta, Gamma, Delta). Each has a pod lead, a floater and 5 brands.
- **20 brands: 16 one-person (80%) and 4 shared**:
  - Kora Activewear: 3 people on separate CS / ACC / NDR. The ACC person backs up CS, and the pod floater backs up ACC.
  - Tidal Home: 2 people share CS (2 needed on Mondays), plus 1 on NDR.
  - Saffron Kitchen: CS every day, ACC Mon–Sat (different calendars in one brand).
  - Orbit Audio: 2 people on CS, Mon–Sat, and both are needed on Saturdays.
- **5 processes**: CS, ACC, RET, NDR and the brand-specific COD (Cash-on-Delivery Verification).
- **Calendar mix (36 brand-processes)**: every rule is used, including `CUSTOM` (Pebble Kids RET runs Mon/Wed/Fri).
- **Holidays**: 1 Jan, 14 Jan, 26 Jan 2027 (plus other 2026–27 dates). Date override: Zest Juices needs 2 people on 25 Jan (sale).
- **Backups**: each pod's floater (and sometimes its lead) is a `backup` on the one-person brands
  that run 7 days, so their weekly offs can be covered.

**Scenarios built in for the demo**

| Scenario                                     | Data                                                                                                                                                                                                                                      |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1: sole employee of a 365-day brand away    | Priya Sharma (Lumen Skincare) on leave 18–19 Jan. Arjun Mehta is the backup                                                                                                                                                               |
| F2: 1 of 3 on a brand away                   | Vikram Singh (Kora CS) on leave 11–13 Jan. Ananya Rao (ACC) is the CS backup                                                                                                                                                              |
| D5: one absence hits two brands              | Sneha Iyer on leave 22 Jan. Petal & Pine has a backup, Quill Stationery doesn't                                                                                                                                                           |
| D7: coverage beats a preferred off           | Nisha Thakur prefers Saturday off, but Orbit Audio needs both people on Saturdays                                                                                                                                                         |
| B6/D6: clashing preferences                  | Ishita and Rahul both prefer Sunday off on shared Tidal Home CS                                                                                                                                                                           |
| C5/D8: gap that can't be fixed automatically | Inkwell Books: 365 days with one person and **no backup**, so Tanvi's weekly offs get flagged                                                                                                                                             |
| E9: a stretch the generator can't avoid      | Nikhil Verma is the only person on Hearth Candles (Mon–Sat), so the only gap-free day off that week is Sun 10 Jan: 8 days in a row, flagged. Fix it offers a day off with cover (e.g. an extra Sun 3 Jan off, the listed backup covering) |
| L1: only approved leave counts               | Pooja (pending) and Kabir (rejected) leaves must be ignored                                                                                                                                                                               |
| Comp-off                                     | Siddharth earned one on 25 Dec 2026 and uses it 8 Jan. Tanvi has one unused                                                                                                                                                               |
| Ad-hoc unavailability                        | Rohan (training, 20 Jan), Ritu (outage, 9 Jan)                                                                                                                                                                                            |
