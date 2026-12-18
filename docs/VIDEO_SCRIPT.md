# Explanation notes (interview prep)

> **To record the demo video, use [DEMO_SCRIPT.md](DEMO_SCRIPT.md).** This file is a longer,
> explanation-first version: use it to practise answering "how and why does it work?" in the
> interview.

**Audience:** the Datastraw reviewers (Ozair, Aryan). They know the brief. They want to see that the
system solves the scheduling problem and that you understand why it works, not a tour of buttons.

**Length:** about 620 spoken words, which is 4:25 at a calm pace (about 140 words a minute), plus
about 30 seconds of pauses while you click: 5 minutes in all. Each scene's time is when it should
_start_. The clicks are in short form; the exact click-by-click version with expected on-screen text
is in [DEMO_SCRIPT.md](DEMO_SCRIPT.md). Set up the same way (guest Chrome window, Do Not Disturb,
**Reset demo data** first, January 2027).

---

## 0:00 · The problem (Overview, nothing clicked)

> Hi, I'm Dev. This is my Smart Roster Management System. The problem: an operations manager has 32
> people across 20 brands and four pods, and every brand has its own operating days. Some run 365
> days, some close on Sundays and holidays, and even processes inside one brand differ. Eighty
> percent of brands have one dedicated person. So when that person is off, the brand has a gap. I
> treated this as a scheduling problem, not a calendar: the system must never silently produce an
> invalid roster.

## 0:35 · How it's modelled (stay on Overview, or show the Rules page)

> The key idea is that the brand's operating calendar and the employee's working schedule are two
> separate things. A brand-process, say Saffron Kitchen customer support, says when cover is needed
> and how many people. An employee says when they can work: weekly offs, leave, comp-offs. Assignments
> link the two, as primary or backup. The engine's job is to match them.

## 1:00 · Generate (click **Generate**)

> Generate runs the engine. It's plain TypeScript, deterministic, no AI deciding anything. It plans
> weekly offs first, the most constrained people first, choosing the day with the lowest cost: leaving
> a client uncovered is worth far more than breaking a preference. Then it assigns work, the scarcest
> brand-process first, primaries then pre-approved backups. Result: 99.4 percent of required days
> covered, six errors, forty-five notes. Errors are hard rules. Notes are soft preferences, shown in
> grey because the roster is still valid.

## 1:45 · Different brand schedules (**Roster** → Brand → _Saffron Kitchen_, then _Orbit Audio_)

> Here is one brand with two calendars. Customer support runs every day, but abandoned-cart
> conversions are closed on Sundays and holidays: those are the dots in the coverage row. And Orbit
> Audio needs two people on Saturdays, a day-specific minimum. Nobody is assumed to share a schedule.

## 2:15 · Conflict detection and a fix (**Overview** → first error, _Inkwell Books_, Wed 6 Jan)

> Now the part the brief cares about. Inkwell Books has one person, runs 365 days, and has no backup
> on purpose. On her weekly off nobody covers it. The system doesn't just say red: it says why, and
> ranks who could cover, with their spare capacity. I choose the pod lead, the roster is re-checked
> instantly, one conflict resolved, none created. The system suggests; the manager decides.

## 2:55 · Handling a change (**Leaves** → add Priya's leave on 20 Jan → **Overview**)

> Now a change after the roster exists. Priya, the only person on Lumen Skincare, takes leave on the
> twentieth. I add the leave and nothing is regenerated. Every page re-checks the saved roster against
> the new data, so the two gaps appear straight away, with suggestions. A manual edit works the same
> way: I can change any cell, and the same validator reports exactly what it fixed or broke.

## 3:35 · A rule I added after review (**Rules** page, the Company working-time rule)

> After an external review I added a rule: nobody works more than six days in a row. Weekly offs are
> counted per week, which on its own allows twelve days straight. The limit is a setting the manager
> can change here. The generator plans around it, but coverage still wins, so in the demo one person
> does end up over the limit. That's flagged as an error instead of being hidden, with a fix: days
> they could take off, each with someone covering their work, checked so nothing new breaks. I also made edits
> safe for two managers: each page carries the roster's version, so a stale edit is refused rather
> than overwriting someone's work.

## 4:10 · Automated versus human (back to Overview; click **Publish**, then _Publish anyway_)

> What's automated: operating days, weekly offs, assignment, validation, suggestions, comp-offs for
> holiday work. What stays human: using someone who isn't a listed backup, approving leave, accepting
> a gap, and publishing. With nine open errors it asks me to confirm. It never publishes an invalid
> roster silently.

## 4:30 · Quality, scale and what's next (stay on screen)

> The engine is pure functions with no database code, so it's covered by 202 unit tests, and 40
> browser flows run against the live app. Doubling the team still takes well under a second, and reads
> are batched per month. With one more week I'd add logins with manager and pod-lead roles, a leave
> approval flow, and an exact solver behind the same validator. Thanks for watching.

---

## Notes for recording

- If you run long, cut the Orbit Audio sentence and the "Automated versus human" list to one line.
- If you run short, add one sentence on Kora Activewear (one of three people on leave: the other two
  still cover everything). Its click path is scene 8 of [DEMO_SCRIPT.md](DEMO_SCRIPT.md).
- Don't read the on-screen numbers if the page shows different ones; someone changed the data. Press
  **Reset demo data** and start again.
- After recording press **Reset demo data** so reviewers find the clean month, then follow
  "After recording" in [DEMO_SCRIPT.md](DEMO_SCRIPT.md) to upload the video as Unlisted.
