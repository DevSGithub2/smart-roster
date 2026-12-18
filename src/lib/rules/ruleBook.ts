// [SHARED · data]
// What: The rule book: every rule that must hold (a red error if broken), every preference (a grey
//       note), and the order in which the engine settles a clash.
// Why:  One source for both the Guide page and the roster assistant, so what the app explains and
//       what the assistant answers can never disagree. Plain data: no React, no I/O.

export type Rule = {
  rule: string;
  value: string;
  where: [label: string, href: string];
  broken: string;
};

// Hard rules: the engine never breaks them on its own. If data makes one impossible, the roster
// still shows the day and lists a red error with a fix (PDF §3C: never silently invalid).
export const MUST_HOLD: Rule[] = [
  {
    rule: "Each brand-process is covered on its open days",
    value:
      "Open days come from its calendar: 365 days · daily, holidays off · Sundays and holidays off · chosen weekdays. A date rule can open or close one day.",
    where: ["Coverage rules", "/rules"],
    broken: "No coverage",
  },
  {
    rule: "Enough different people on it that day",
    value: "Minimum staff, default 1. Can differ by weekday (Saturdays need 2) or date (sale day).",
    where: ["Coverage rules", "/rules"],
    broken: "Under minimum staff",
  },
  {
    rule: "Nobody works while away",
    value:
      "Approved leave, a comp-off and an unavailable day block the whole day. Pending or rejected leave is ignored.",
    where: ["Leaves & comp-offs", "/leaves"],
    broken: "Off or on leave on a required day",
  },
  {
    rule: "Weekly offs are given",
    value:
      "Each person's number of offs per Monday–Sunday week, default 1. A 1–3 day stub week at the month's edge is skipped.",
    where: ["Employees", "/employees"],
    broken: "Weekly off missing",
  },
  {
    rule: "Not too many days in a row",
    value:
      "At most 6 working days in a row by default (2–14), counted across months too, for everyone.",
    where: ["Coverage rules", "/rules"],
    broken: "Too many days in a row",
  },
  {
    rule: "No more than a person can handle",
    value: "Brand-processes per person per day, default 4 (e.g. CS + ACC for two small brands).",
    where: ["Employees", "/employees"],
    broken: "Over capacity",
  },
  {
    rule: "One shift a day",
    value: "Everything runs the 10:00–19:00 day shift; two different shifts on one day clash.",
    where: ["Coverage rules", "/rules"],
    broken: "Shift clash",
  },
  {
    rule: "Only people set up for the work",
    value:
      "The engine assigns a brand-process only to its primaries and listed backups. Anyone else is your call.",
    where: ["Coverage rules", "/rules"],
    broken: "A gap, with who could cover",
  },
  {
    rule: "Public holidays",
    value:
      "A person is off on a holiday unless one of their brand-processes runs that day. Working one earns a comp-off, credited when you publish.",
    where: ["Holidays", "/holidays"],
    broken: "Shown as a holiday (H)",
  },
];

// Soft rules: wishes the engine tries to meet; a miss is a grey note and the roster stays valid.
export const PREFERENCES: Rule[] = [
  {
    rule: "Preferred weekly-off day",
    value: "Each person can pick days they'd like off. Client coverage always comes first.",
    where: ["Employees", "/employees"],
    broken: "Note: preference not met",
  },
  {
    rule: "Co-workers off on different days",
    value: "People on the same brand-process get different off days where possible.",
    where: ["Employees", "/employees"],
    broken: "Spread automatically",
  },
  {
    rule: "Fair share of backup days",
    value: "A gap goes to the backup called in the fewest days so far this month.",
    where: ["Overview", "/"],
    broken: "See Fair share of work",
  },
];

// The order the engine settles a clash in: each step outweighs everything below it.
export const WHO_WINS = [
  ["A client left uncovered", "100,000", "Never chosen while any other day works."],
  ["More days in a row than the limit", "10,000", "Rest beats a wish."],
  ["Not the person's preferred day", "500", "So coverage beats a preferred off (PDF §3D)."],
  ["A backup has to step in", "100", "Prefer days the brand's own people can cover."],
  ["That backup wanted the day off", "10", "Respect a colleague's wish on a tie."],
  ["Many co-workers off the same day", "1", "Spread offs across the week."],
] as const;
