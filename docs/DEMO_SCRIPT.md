# Demo video script (3 minutes 45 seconds)

**Record this one.** The PDF (§7.3) asks for a 3–5 minute walkthrough of **roster generation,
different brand schedules, conflict detection, and how the app handles a change**. This script does
all four in about 3:45, then closes with how it's built (PDF §5) and why you can trust it (PDF §10).

Each scene: **Click** = what to do · **You'll see** = what appears · **Say** = the words (use your
own, don't memorise). About 500 words in total, at a calm pace.

## Before you record (5 min)

1. Chrome **guest window**, 100% zoom, full screen, Do Not Disturb on.
2. Open <https://smart-roster-five.vercel.app>, press **Reset demo data**, confirm. Stay on **January 2027**.
3. **Cmd+Shift+5** → Record Entire Screen → Options: microphone on, Show Mouse Clicks.
4. Practise once, then **Reset demo data** again before the real take. Point the mouse at what you say.

## What the PDF asks, and the scene that shows it

| PDF asks for                                                                                                                | Scene |
| --------------------------------------------------------------------------------------------------------------------------- | ----- |
| Roster generation (§3C)                                                                                                     | 2     |
| Different brand schedules: 365-day / holidays off / Sundays off, minimum staff on a day, calendar ≠ person's schedule (§3B) | 3     |
| Views: company, pod, brand, process, employee (§3E)                                                                         | 3     |
| Conflict detection: no cover, leave vs coverage, rules vs preferences, flagged for the manager (§3D)                        | 4, 5  |
| Handling a change: sole person away; one of three away (§3F)                                                                | 6     |
| Never silently publish an invalid roster (§3C, §10); explain how it works (§5)                                              | 7     |

---

## 1 · The problem · 0:00–0:20 · Overview

**Click:** nothing.

**Say:** "Hi, I'm Dev. A manager has 32 people, 20 brands and 4 pods. Every brand has its own working
days, and most brands have just one person. So when that person is off, the brand has a gap. My
system makes the roster, checks it, and never hides a problem."

## 2 · Generate · 0:20–0:45

**Click:** point at the month picker (January 2027) → **Generate**.
**You'll see:** "Draft roster for January 2027 generated · 99.4% of required days covered · 6 errors · 45 notes".

**Say:** "I pick a month and press Generate. The engine is plain TypeScript with fixed rules, so the
same data always gives the same roster. No AI decides anything. It plans weekly offs, then assigns
people. 99.4% of required days are covered. Red errors are broken hard rules. Grey notes are only
preferences."

## 3 · Different brand schedules and views · 0:45–1:15

**Click:** **Roster** → picker **Brand** → **Saffron Kitchen**. **Point at:** the ACC coverage row dots
(Sundays, 1, 14 and 26 Jan). Then picker → **Orbit Audio**, point at a Saturday. Then flick through
**Company**, **Process**, **Employee** (Priya).

**Say:** "Each brand's working days are stored separately from each person's schedule. At Saffron
Kitchen, support runs every day, but abandoned-cart work is closed on Sundays and holidays: those dots
mean not needed. Orbit Audio needs two people on Saturdays. The same roster shows by company, pod,
brand, process or person."

## 4 · Conflict detection and a fix · 1:15–2:05

**Click:** **Overview** → first error, _Inkwell Books · CS · Wed 6 Jan_ → **AI suggestion** → **Fix it:
choose who covers** → **Assign** next to _Lakshmi Pillai_.
**You'll see:** "Lakshmi Pillai now covers Inkwell Books · CS · 1 conflict resolved, 0 new".

**Say:** "Inkwell Books has one person and no backup, and it runs 365 days. On her weekly off, nobody
covers it. The system explains why, links to where to fix it, and ranks who could cover. The AI
suggestion explains it in plain words, but it is only advice. I choose the pod lead, and the whole
roster is re-checked instantly: one problem fixed, nothing new broken."

## 5 · Hard rules beat preferences · 2:05–2:30

**Click:** open the **45 notes** → _Nisha Thakur · Preference not met_. Scroll up to _Nikhil Verma ·
Too many days in a row_.

**Say:** "Nisha prefers Saturdays off, but Orbit needs two people, so the client wins and the note
records it. Nikhil works eight days in a row, over the company limit of six, which the manager can
change. It's flagged with a Give day off fix instead of being hidden."

## 6 · Handling a change · 2:30–3:15

**Click:** **Leaves & comp-offs** → **Add leave** → _Priya Sharma_, From and To _20 Jan 2027_ → **Add**
→ **Overview**. Then **Roster** → **Brand** → **Kora Activewear**, point at 11–13 Jan.
**You'll see:** "Data changed since the last saved check: 2 new, 0 resolved", two errors for _Lumen
Skincare_ on Wed 20 Jan.

**Say:** "Now a change after the roster exists. Priya, the only person on Lumen Skincare, takes leave on
the 20th. I add the leave and nothing is rebuilt. The saved roster is re-checked and two gaps appear
at once, with who could cover. A cancelled leave frees her again the same way. And when one of three is
away, like Vikram at Kora Activewear on the 11th to 13th, the system checks that the other two still
cover everything, and they do."

## 7 · Publish and close · 3:15–3:45

**Click:** **Publish**. **You'll see:** "Publish with 7 open errors?" (7 if you followed this script;
read the number off the screen). Click **Publish anyway**. Then show **Employees** (search box) and **Guide**.

**Say:** "With open errors, it asks me to confirm. It never publishes a broken roster silently. Everything
is managed from the UI with no code changes, and the roster exports to CSV. It's Next.js and Supabase,
with the engine as pure, tested functions: 211 unit tests and 40 browser tests. Keys stay on the
server, every input is validated, the database has row-level security, and the AI only sees one
conflict's facts. With another week I'd add logins with manager and pod-lead roles. Thanks for watching."

---

## If you run long or short

- **Long:** skip Orbit Audio and the Nikhil sentence. All four PDF must-shows stay.
- **AI suggestion slow:** say "the AI is optional" and press **Assign**.
- **Numbers differ:** press **Reset demo data** and start again.

## After recording

1. Press **Reset demo data**. 2. Trim in QuickTime (Edit → Trim). 3. Upload to YouTube as **Unlisted**
   (or Drive, "Anyone with the link") and test it in Incognito. 4. Send me the link to add to the README
   and `docs/SUBMISSION_EMAIL.md`.

## If a reviewer asks later

| Question                        | Short answer                                                                                      |
| ------------------------------- | ------------------------------------------------------------------------------------------------- |
| Why no AI to build the roster?  | A roster must be correct and repeatable. Fixed rules can be tested; AI can only explain problems. |
| How is validity checked?        | One checker, `validateRoster`, runs after generating, every edit and every change.                |
| Sole person on a brand is away? | Shown as an error with ranked cover and one-click Assign.                                         |
| Hard rules vs preferences?      | Coverage, leave, capacity and days in a row are errors. Favourite day off is a grey note.         |
| Team doubles?                   | About 20 ms now, so well under a second; reads are batched per month.                             |
