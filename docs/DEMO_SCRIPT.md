# Demo video script (5 minutes)

**This is the script to record.** The brief (§7) asks for a 3–5 minute video showing **roster
generation, different brand schedules, conflict detection and handling a change**. This script shows
all four, plus every other feature, in about 5 minutes.

How to read it: each scene has **Click** (what to do), **You'll see** (what appears), and **Say**
(the words, in plain English). Say the words in your own way; you don't have to memorise them. The
numbers were checked on the live app. If yours differ, someone changed the demo data: press **Reset
demo data** and start again.

---

## What the PDF asks, and where the video shows it

The brief's §7.3 asks for **"a 3–5 minute walkthrough demonstrating roster generation, different
brand schedules, conflict detection, and how the application handles a change."** §10 adds that
reliable scheduling and clear conflict detection matter more than a pretty interface.

| PDF asks for                                                                                                                                           | Scene   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| **Roster generation** (§3C: pick a month, generate; show who works, who is off, coverage)                                                              | 2       |
| **Different brand schedules** (§3B: 365-day vs holidays off vs Sundays and holidays off; minimum staff on specific days; calendar ≠ employee schedule) | 3       |
| Views for each stakeholder (§3E: company, pod, brand, process, employee)                                                                               | 3, 4, 8 |
| **Conflict detection** (§3D: no one available, leave vs coverage, too few people, rules vs preferences, flagged for the manager)                       | 5, 6    |
| **Handling a change** (§3F: sole person on a brand away → gap flagged with a fix; one of three away → do the others still cover?)                      | 7, 8    |
| Manual edits validated (§2, §3E)                                                                                                                       | 9       |
| Never silently publish an invalid roster (§3C)                                                                                                         | 10      |
| Optional extras (§6: AI explanations, backup suggestions, CSV, new brands without code changes)                                                        | 5, 11   |
| Explain how it works and why (§5)                                                                                                                      | 2, 11   |

---

## Before you record (5 minutes)

1. Open <https://smart-roster-five.vercel.app> in a Chrome **guest window** (no bookmarks or
   account picture). Zoom 100% (Cmd+0) and make the window fill the screen.
2. On the Overview, press **Reset demo data** and confirm. Keep the month on **January 2027**.
3. Turn on **Do Not Disturb**.
4. Press **Cmd+Shift+5** → _Record Entire Screen_ → _Options_: microphone on, tick _Show Mouse
   Clicks_.
5. Do one practice run, then press **Reset demo data** again before the real take.
6. Speak slowly, and point the mouse at whatever you are talking about.

---

## 1 · The problem · 0:00–0:25 · Overview

**Proves:** PDF §1 and §10: the problem, and why correctness comes first.

**Click:** nothing.

**Say:**

> Hi, I'm Dev. This is my Smart Roster Management System. A manager has 32 people, 20 brands and 4
> pods. Every brand has its own working days, and 80% of brands have only one person. So the real
> problem isn't drawing a calendar. It's making a roster that is valid, and when that's impossible,
> showing exactly what needs attention. The system never hides a problem.

## 2 · Generate the roster · 0:25–0:55

**Proves:** PDF §3C and §7.3 "roster generation".

**Click:** point at the month picker (January 2027), then **Generate** (top right).

**You'll see:** "Draft roster for January 2027 generated · 99.4% of required days covered · 6 errors
· 45 notes".

**Say:**

> Generate runs my scheduling engine. It's plain TypeScript with fixed rules, so the same data always
> gives the same roster. No AI makes decisions. It gives everyone their weekly offs, avoiding the days
> their brand needs them, then assigns the main people, then the listed backups. 99.4% of required
> days are covered. Red errors are hard rules that are broken. Grey notes are just preferences that
> weren't met.

## 3 · Different brand schedules · 0:55–1:30

**Proves:** PDF §3B and §7.3 "different brand schedules".

**Click:** **Roster** (sidebar) → view picker **Brand** → brand **Saffron Kitchen**.
**Point at:** the _Saffron Kitchen · ACC_ coverage row: the dots on Sundays and on 1, 14 and 26 Jan.

**Say:**

> A brand's working days are stored separately from each person's schedule. At Saffron Kitchen,
> customer support runs every day, but abandoned-cart work is closed on Sundays and public holidays.
> Those dots mean "not needed that day". The coverage row shows a tick when the day is covered.
> Every brand-process picks one of three calendars: every day, holidays off, or Sundays and
> holidays off.

**Click:** brand picker → **Orbit Audio**. **Point at:** a Saturday column.

> Orbit Audio needs two people on Saturdays: a minimum for one specific day.

## 4 · The five views · 1:30–1:50

**Proves:** PDF §3E: company, pod, brand, process and employee views.

**Click:** view picker → **Company** (scroll a little) → **Process** → **CS** → **Employee** → **Priya
Sharma**.

**Say:**

> The same roster can be seen five ways: the whole company, each pod lead's team, each brand, each
> process, and each person. Here's Priya: working days, weekly offs, and leave on the 18th and
> 19th.

## 5 · Conflict detection and a fix · 1:50–2:35

**Proves:** PDF §3D and §7.3 "conflict detection"; §6 AI explanations and backup suggestions.

**Click:** **Overview**. **Point at:** the first error, _Inkwell Books · CS_, Wed 6 Jan. Open its
**How to fix** box and press **AI suggestion**.

**You'll see:** a purple box with a short AI explanation recommending a person.

**Say:**

> Here's the first error. Inkwell Books has one person, Tanvi, works 365 days a year, and has no
> backup. On Tanvi's weekly off, nobody covers it. Every error says why it happened and how to fix
> it, with links to the right page. The AI suggestion explains it in plain words, but it's only
> advice. It never changes the roster.

**Click:** **Fix it: choose who covers** → **Assign** next to _Lakshmi Pillai_.

**You'll see:** "Lakshmi Pillai now covers Inkwell Books · CS · 1 conflict resolved, 0 new".

> The system ranks who could cover. I pick the pod lead, and it re-checks the whole roster
> instantly: one problem solved, nothing new broken. The system suggests; the manager decides.

## 6 · Too many days in a row, and notes · 2:35–3:00

**Proves:** PDF §3D: rules vs preferences ("a required client coverage day should take priority over a preferred weekly-off day").

**Click:** under _Nikhil Verma · Too many days in a row_, **Fix it: choose a day off** → **Give day
off** next to _Sun 3 Jan off_.

**You'll see:** "Nikhil Verma now has Sun 3 Jan off · 1 conflict resolved, 0 new".

**Say:**

> Nobody may work more than six days in a row; the manager can change that number. Nikhil works
> eight, so the system offers a day off with someone else covering that work.

**Click:** **45 notes** to open them. **Point at:** _Nisha Thakur · Preference not met_.

> Grey notes are preferences. Nisha likes Saturdays off, but Orbit needs two people then. The client
> wins, and the note records it instead of hiding it.

## 7 · Handling a change · 3:00–3:30

**Proves:** PDF §3F and §7.3 "how the application handles a change" (the sole person on a brand is away).

**Click:** **Leaves & comp-offs** → **Add leave** → Employee _Priya Sharma_, From and To _20 Jan
2027_ → **Add**. Then **Overview**.

**You'll see:** "Data changed since the last saved check: 2 new, 0 resolved", and two new errors for
_Lumen Skincare_ on Wed 20 Jan.

**Say:**

> Now a change after the roster is made: Priya takes leave on the 20th. I just add the leave. Nothing
> is rebuilt. The saved roster is re-checked, and because Priya is Lumen Skincare's only person, two
> gaps appear straight away. Each How to fix box lists who could cover, and one click on Assign
> fixes it, like I showed earlier. If a leave is cancelled, the person is freed again the same way.

## 8 · One of three people away · 3:30–3:50

**Proves:** PDF §3F: "if one of three employees assigned to a brand is unavailable".

**Click:** **Roster** → **Brand** → **Kora Activewear**. **Point at:** 11–13 Jan.

**Say:**

> Kora Activewear has three people. Vikram is on leave from the 11th to the 13th. The system checks
> that the other two still cover everything: Ananya takes customer support on top of abandoned-cart work,
> and Karan keeps NDR. All three rows stay green.

## 9 · Edit a cell by hand · 3:50–4:10

**Proves:** PDF §2 and §3E: manual changes, validated.

**Click:** brand picker → **Lumen Skincare** → Priya's cell on **Tue 5** → **Weekly off** → **Save
and re-check**.

**You'll see:** "…updated, but it caused new conflicts · 0 conflicts resolved, 2 new".

**Say:**

> The manager can edit any cell. I give Priya the 5th off, and the same checker shows the impact
> immediately: two new gaps, before anything is published.

## 10 · Publish · 4:10–4:25

**Proves:** PDF §3C: never silently produce an invalid roster.

**Click:** **Publish** → **Publish anyway**.

**You'll see:** "Publish with 8 open errors?" first.

**Say:**

> When I publish with open errors, it asks me to confirm. It never publishes a broken roster
> silently. Publishing also gives a comp-off to everyone who worked a public holiday.

## 11 · Everything else, and how it's built · 4:25–5:00

**Proves:** PDF §3A (managing data without code changes), §5 (explain your approach), §6 (CSV export).

**Click:** sidebar **Employees** (type in the search box) → **Coverage rules** → **Guide**.

**Say:**

> Employees, brands, processes, pods, rules, leaves and holidays are all managed here, with search,
> and no code changes. The Guide explains the whole system to a new user, and the roster exports to
> CSV.
>
> Under the hood: Next.js and Supabase. The engine is pure functions, tested by 211 unit tests and 42
> browser test steps. For security, secret keys stay on the server, every input is checked, the
> database has row-level security, and the AI only sees one conflict's facts, with rate limits. With
> one more week, I'd add logins with manager and pod-lead roles. Thanks for watching.

---

## If you run short or long on time

- **Running long:** skip scene 4 (the five views) or scene 8 (Kora). Every PDF must-show is still
  covered: 2 = generation, 3 = brand schedules, 5–6 = conflicts, 7 = a change.
- **AI suggestion slow or failing:** say "the AI is optional" and move on to **Assign**. It doesn't
  affect anything else.
- **Numbers differ:** stop, press **Reset demo data**, and start again.

## After recording

1. On the Overview, press **Reset demo data**, so reviewers find the clean month.
2. Stop the recording from the menu bar. Trim the start and end in QuickTime (Edit → Trim).
3. Upload to YouTube as **Unlisted** (or Google Drive with "Anyone with the link"). Check the link in
   an Incognito window.
4. Put the link in `docs/SUBMISSION_EMAIL.md` and the README.

## If a reviewer asks you later

| Question                                    | Short answer                                                                                                                                               |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Why no AI to build the roster?              | A roster must be correct and the same every time. Fixed rules can be tested; AI can't promise that. AI only explains problems.                             |
| How do you know the roster is valid?        | One checker (`validateRoster`) runs after generating, after every edit and after every change. Generation and checking are separate, so edits are checked. |
| What if the only person on a brand is away? | The gap is shown as an error, with ranked people who could cover and one-click Assign.                                                                     |
| Hard rules vs preferences?                  | Hard rules (coverage, leave, capacity, days in a row) are errors. Preferences (favourite day off) are grey notes. Coverage always wins.                    |
| What if the team doubles?                   | The engine's work grows with days × brand-processes × people; double the team still takes well under a second. Data is read in a few batched queries.      |
| Is it secure?                               | Keys only on the server, Zod checks on every input, row-level security, no raw SQL, AI gets only conflict facts and is rate-limited.                       |
