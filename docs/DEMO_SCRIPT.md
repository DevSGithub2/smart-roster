# Demo video script (about 4½ minutes)

The brief asks for 3–5 minutes showing **roster generation, different brand schedules, conflict
detection and handling a change**. Every click and number below was checked on the live app; if
what you see differs, someone has changed the demo data, so press **Reset demo data** and restart.

## Before you record

1. Open <https://smart-roster-five.vercel.app> in a Chrome **guest window** (no personal bookmarks
   or account picture). Hide the bookmarks bar (Cmd+Shift+B), zoom 100% (Cmd+0), and make the window
   fill the screen. Close other tabs.
2. On the Overview, press **Reset demo data**, then confirm. Stay on **January 2027**.
3. Turn on **Do Not Disturb** so no notifications appear.
4. Press **Cmd+Shift+5** → _Record Entire Screen_ → _Options_: Microphone = your Mac's microphone,
   tick _Show Mouse Clicks_. Do one practice run first, then **Reset demo data** again.
5. Speak slower than feels natural, and move the mouse to whatever you are talking about.

## Scenes

### 1. Intro · 0:00–0:20 · Overview

**Click:** nothing yet.

> Hi, I'm Dev. This is my Smart Roster Management System for Datastraw. The demo has 32 people,
> 20 brands and 4 pods. The goal isn't a calendar: it's a roster that's valid, and when that's
> impossible, a clear list of what needs attention.

### 2. Generate · 0:20–0:50

**Click:** **Generate** (top right).
**You'll see:** "Draft roster for January 2027 generated · 99.4% of required days covered ·
6 errors · 45 notes".

> Generate runs the scheduling engine: plain TypeScript, deterministic, no AI deciding. It plans
> everyone's weekly offs around the days their brands need them, assigns the primary people, then
> pre-approved backups. 99.4% of required days are covered. Six errors and forty-five notes
> remain, and it tells me exactly what they are. It also keeps everyone to at most six days in a row,
> a company rule the manager can change.

### 3. Different brand schedules · 0:50–1:35

**Click:** **Roster** (sidebar) → view picker **Brand view** → brand picker **Saffron Kitchen**.
**Point at:** the _Saffron Kitchen · ACC_ coverage row: dots on Sundays and on the holidays
(1, 14 and 26 Jan). Then Manoj's **CS** cell on Thu 14.

> Each brand-process has its own operating calendar, kept separate from each person's working
> schedule. At Saffron Kitchen, customer support runs every day, but abandoned-cart conversions are
> closed on Sundays and public holidays: those are the dots. On the 14th, a holiday, Manoj has no
> ACC work, so Manoj covers CS while Ayesha is off.

**Click:** brand picker → **Orbit Audio**. **Point at:** a Saturday column.

> Orbit Audio needs both of its people on Saturdays: a minimum for a specific day.

### 4. Conflict detection · 1:35–2:00

**Click:** **Overview** (sidebar). **Point at:** the first error, _Inkwell Books · CS_, Wed 6 Jan.

> Errors are hard rules: required coverage, leave, capacity. Inkwell Books has one person, Tanvi,
> runs 365 days, and has no backup on purpose. So on Tanvi's weekly off nobody covers it, and the
> system says why and who could.

### 5. Fix a gap · 2:00–2:25

**Click:** under the Inkwell error, **Fix it: choose who covers (5 options)** → **Assign** next to
_Lakshmi Pillai_ (the pod lead, ranked first).
**You'll see:** "Lakshmi Pillai now covers Inkwell Books · CS · 1 conflict resolved, 0 new", and
coverage becomes 942 of 946.

> Fix it lists cover options, ranked: a floater in the same pod first, then people already doing CS
> for another brand, with their spare capacity. Assigning Lakshmi re-checks the roster instantly:
> one conflict resolved, nothing new.

### 6. Rules beat preferences · 2:25–2:40

**Click:** **45 notes** (below the errors) to open them. **Point at:** _Nisha Thakur · Preference
not met_.

> Notes (grey) are soft rules, mostly preferences: the roster is still valid. Nisha prefers Saturdays off, but Orbit needs two people on Saturdays,
> so the client requirement wins, and the broken preference is recorded, not hidden.

### 6b. Optional, if you have time: too many days in a row · about 20 s

**Click:** on the Overview, under _Nikhil Verma · Too many days in a row_, **Fix it: choose a day
off for Nikhil Verma** → **Give day off** next to _Sun 3 Jan off_.
**You'll see:** "Nikhil Verma now has Sun 3 Jan off · 1 conflict resolved, 0 new".

> Nikhil works eight days in a row. The fix is a day off with someone covering that work: here
> Farhan, the listed backup for Copper Cookware. Each option was checked by the same validator to
> clear the error without creating a new one.

If you show this, the publish dialog in scene 10 says **8** open errors instead of 9.

Optional too: press **AI suggestion** in any error's How to fix box (needs `GROQ_API_KEY` in
Vercel). The AI explains the problem and recommends one of the engine's fixes; it changes nothing.

### 7. Handle a change · 2:40–3:15

**Click:** **Leaves & comp-offs** (sidebar) → **Add leave** → Employee _Priya Sharma_, From and To
_20 Jan 2027_ (Planned and Approved are already set) → **Add**.
**You'll see:** "Added. The roster has been re-checked."
**Click:** **Overview**. **You'll see:** "Data changed since the last saved check: 2 new,
0 resolved", and two new errors for _Lumen Skincare_ on Wed 20 Jan.

> Now a change: Priya takes leave on the 20th, after the roster was made. I just add the leave.
> Nothing is rebuilt: the saved roster is re-checked against the change. Priya is Lumen Skincare's
> only regular person, so both of its processes now show a gap on the 20th, each with ranked cover
> options.

### 8. One of three away · 3:15–3:40

**Click:** **Roster** → **Brand view** → **Kora Activewear**. **Point at:** 11–13 Jan: Vikram's
**L** cells, Ananya's **ACC+1** cells, and the three coverage rows.

> And when one of three people is away: Kora Activewear has three people on three processes, and
> Vikram is on leave from the 11th to the 13th. The system checks that the other two still cover
> everything: Ananya takes CS on top of ACC, that's the "ACC plus one", and Karan keeps NDR.

### 9. Edit the roster · 3:40–4:05

**Click:** brand picker → **Lumen Skincare** → Priya's cell on **Tue 5** → **Weekly off** →
**Save and re-check**.
**You'll see:** "Priya Sharma · Tue 5 Jan updated, but it caused new conflicts · 0 conflicts
resolved, 2 new".

> The manager can change any cell. Here I give Priya the 5th off. The edit is validated by the same
> function, and the impact shows straight away: two new gaps, before anything is published. Manual
> edits are kept when the roster is regenerated.

### 10. Publish and close · 4:05–4:35

**Click:** **Publish** (top right). **You'll see:** "Publish with 9 open errors?" → **Publish
anyway**.

> Finally, publish. With open errors it asks me to confirm; it never publishes an invalid roster
> silently. Publishing also credits comp-offs to everyone who works a public holiday. Employees,
> brands, rules, leaves and holidays are all editable on the Manage pages, with no code changes.
> Under the hood it's Next.js and Supabase, with the engine as pure, tested TypeScript functions.
> Thanks for watching.

## After recording

1. Back on the Overview, press **Reset demo data**, so reviewers find the clean month.
2. Stop the recording with the stop button in the menu bar. The video is saved to the Desktop.
   Open it in QuickTime and trim the start and end (Edit → Trim).
3. Upload it to YouTube as **Unlisted** (anyone with the link can watch without signing in), and
   check the link in a private window. Google Drive also works with "Anyone with the link".
4. Put the link in `docs/SUBMISSION_EMAIL.md` and the README.
