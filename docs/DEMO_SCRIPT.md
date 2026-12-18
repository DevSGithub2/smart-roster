# Demo video script (4 minutes)

The PDF (§7.3) asks for a **3–5 minute walkthrough of roster generation, different brand
schedules, conflict detection, and how the application handles a change**, and (§5) that you can
**explain how it works and why**. This script does all of that in about 4 minutes: the four
must-shows in the app, with the rules, the tech stack and how the parts connect explained as you go.

Each scene: **Click** (what to do) · **Say** (about 140 words a minute; use your own words, you
don't have to memorise it). If a number on screen differs, press **Reset demo data** and restart.

## Before you record

1. Open <https://smart-roster-five.vercel.app> in a Chrome guest window, zoom 100%, window full screen.
2. Press **Reset demo data** and confirm. Stay on **January 2027**. Turn on Do Not Disturb.
3. **Cmd+Shift+5** → Record Entire Screen → microphone on. Do one practice run, then reset again.
4. Afterwards: press **Reset demo data** again, trim in QuickTime, upload to YouTube as Unlisted.

## 1 · The problem · 0:00–0:25 · Overview

**Click:** nothing.

**Say:**

> Hi, I'm Dev. This is my Smart Roster Management System. A manager has 32 people, 20 brands and 4
> pods. Every brand has its own working days, and 80% of brands have just one person. So when that
> person is off, a client has no cover. The goal isn't a calendar. It's a roster that is valid, and
> when that's impossible, a clear list of what needs attention. It never silently produces an
> invalid roster.

## 2 · Generate, and the deterministic rules · 0:25–1:05

**Click:** point at the month picker, then **Generate**. You'll see "99.4% covered · 6 errors · 45 notes".

**Say:**

> Generate runs my scheduling engine. It's plain TypeScript, with no AI deciding anything, so the
> same data always gives the same roster. It works in order. First, which days each brand needs
> cover. Then who is away: approved leave, comp-offs and holidays are fixed facts. Then weekly offs:
> the number of offs is a hard rule, and the day is chosen by cost. A gap with nobody to cover costs
> most, then a stretch past the six-days-in-a-row limit, then a missed preference, then needing a
> backup. So client coverage beats the limit, and the limit beats a preferred day. Finally it
> assigns people: main people first, then listed backups, the scarcest brand first, and the backup
> called in least goes first, so the work is shared fairly. The Fair share of work card shows it.

## 3 · Different brand schedules and views · 1:05–1:40

**Click:** **Roster** → view **Brand** → click the brand box and type **saff**, Enter → **Saffron
Kitchen** (point at the dotted ACC row), then type **orbit** → **Orbit Audio** (a Saturday), then
flick through **Company**, **Pod**, **Process**, **Employee**.

**Say:**

> Each process has its own operating calendar: every day, holidays off, or Sundays and holidays off,
> plus minimums for a specific day. At Saffron Kitchen, support runs every day but abandoned-cart
> is closed on Sundays and holidays: those dots. Orbit Audio needs two people on Saturdays. The
> brand's calendar and the employee's schedule are kept separate, and the engine matches them. Same
> roster, five views: company, pod, brand, process and employee. Every long list is searchable, so
> I type a few letters instead of scrolling through twenty brands.

## 4 · Conflict detection and fixes · 1:40–2:25

**Click:** **Overview** → first error, _Inkwell Books · CS · Wed 6 Jan_ → **How to fix** → **AI
suggestion** → **Fix it: choose who covers** → **Assign** _Lakshmi Pillai_. Then **Fix all** (top right of the error list): read the plan →
**Apply 5 fixes**.

**Say:**

> One checker, validateRoster, finds nine kinds of problem. Hard rules are red errors: missing
> cover, leave, capacity, days in a row. Preferences are grey notes: the roster is still valid.
> Inkwell Books has one person and no backup, so on her weekly off nobody covers it. The error says
> why and ranks who could help. The AI suggestion explains it in plain words, but it never changes
> anything. I press Assign, and the whole roster is re-checked instantly: one fixed, none created.
> For the other five I press Fix all. It shows its plan first: each change is the engine's top fix,
> checked before the next one, so one fix can never break another. I apply it, and every error is
> gone. Anything it couldn't fix would stay red for me to decide.

_Optional, if you have 10 seconds:_ click **Ask** (bottom right) → _Who works on 20 Jan, and is every
brand covered?_ Say: "There's also an assistant that answers from the app's own rules and saved
roster. It explains; it never changes anything."

## 5 · Handling a change · 2:25–3:00

**Click:** **Leaves & comp-offs** → **Add leave** → Employee box: type **pri**, Enter (_Priya
Sharma_) → _20 Jan 2027_ → **Add** →
**Overview** (two new errors). Then **Roster** → **Brand** → **Kora Activewear**, 11–13 Jan.

**Say:**

> Now a change after the roster exists. Priya, the only person on Lumen Skincare, takes leave on the
> twentieth. I add the leave and nothing is rebuilt: the saved roster is re-checked, and two gaps
> appear straight away, with cover suggestions. A cancelled leave frees the person again the same
> way. And when one of three is away, as with Vikram at Kora Activewear, the system checks the
> other two still cover everything, which they do.

## 6 · How it's built · 3:00–3:40

**Click:** **Publish** → **Publish anyway** (it asks because errors remain), then the **Guide** page.

**Say:**

> The front end is Next.js 16 and React with Tailwind and shadcn. Pages are built on the server, and
> only interactive parts run in the browser. Every change goes through a server action that checks
> its input with Zod, then a service that loads the month, calls the engine, and saves. The engine
> is pure functions with no database or UI code, which is why it's deterministic and testable: 235
> unit tests and 42 browser tests. The data lives in Supabase Postgres with row-level security on
> all 16 tables, and the browser never talks to it directly. Edits carry a version, so a stale edit
> is refused. Publishing with errors needs confirmation, so an invalid roster is never silent.

## 7 · What's automated, and close · 3:40–4:00

**Say:**

> Automated: operating days, weekly offs, assignment, checking, suggestions. Left to the manager:
> using people who aren't listed backups, approving leave, accepting a gap, and publishing. With one
> more week I'd add logins with manager and pod-lead roles. Thanks for watching.

## PDF checklist (tick as you record)

- [ ] **Roster generation** (§3C): scene 2
- [ ] **Different brand schedules** (§3B), calendar vs employee schedule, minimum on a day: scene 3
- [ ] Views: company, pod, brand, process, employee (§3E): scene 3
- [ ] **Conflict detection**, hard vs preferences, flagged for the manager (§3D): scene 4
- [ ] **Handling a change**, sole person away, one of three away (§3F): scene 5
- [ ] Explain how it works and why: scenes 2 and 6 (§5)

If you run over 4 minutes, shorten scene 6; all four required points are in scenes 2–5.
