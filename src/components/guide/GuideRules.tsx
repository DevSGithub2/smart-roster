// [FRONTEND · server component]
// What: The Guide's precise rule book: every rule that must hold (a red error if broken) and every
//       preference (a grey note), each with its exact value, where to change it, and what the app
//       shows when it cannot be met; then the order in which the engine settles a clash.
// Why:  PDF §3B–§3D and §5: the manager and the reviewer should be able to read exactly what the
//       engine enforces and why one rule beats another. Text only, so it shows at once.

import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type Rule = { rule: string; value: string; where: [label: string, href: string]; broken: string };

// Hard rules: the engine never breaks them on its own. If data makes one impossible, the roster
// still shows the day and lists a red error with a fix (PDF §3C: never silently invalid).
const MUST_HOLD: Rule[] = [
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
const PREFERENCES: Rule[] = [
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
const WHO_WINS = [
  ["A client left uncovered", "100,000", "Never chosen while any other day works."],
  ["More days in a row than the limit", "10,000", "Rest beats a wish."],
  ["Not the person's preferred day", "500", "So coverage beats a preferred off (PDF §3D)."],
  ["A backup has to step in", "100", "Prefer days the brand's own people can cover."],
  ["That backup wanted the day off", "10", "Respect a colleague's wish on a tie."],
  ["Many co-workers off the same day", "1", "Spread offs across the week."],
] as const;

/** A table of rules: what it is, its exact value, where to change it, and what shows if broken. */
function RuleTable({ rules, caption }: { rules: Rule[]; caption: string }): React.ReactElement {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-muted/50 text-muted-foreground text-left text-xs">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">
              Rule
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Exactly
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Change it on
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              If it can&apos;t be met
            </th>
          </tr>
        </thead>
        <tbody>
          {rules.map((r) => (
            <tr key={r.rule} className="border-t align-top">
              <th scope="row" className="px-3 py-2 text-left font-medium">
                {r.rule}
              </th>
              <td className="text-muted-foreground px-3 py-2">{r.value}</td>
              <td className="px-3 py-2 whitespace-nowrap">
                <Link href={r.where[1]} className="text-primary hover:underline">
                  {r.where[0]}
                </Link>
              </td>
              <td className="text-muted-foreground px-3 py-2">{r.broken}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Every rule, exactly, and which one wins in a clash. */
export function GuideRules(): React.ReactElement {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>The rules, precisely</h2>
        </CardTitle>
        <CardDescription>
          Two kinds of rule. <strong>Must hold</strong>: the engine never breaks one by itself; if
          the data makes it impossible, you get a red error with a fix. <strong>Preferences</strong>
          : met when possible; a miss is a grey note and the roster is still valid.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <section aria-labelledby="must-hold" className="flex flex-col gap-2">
          <h3 id="must-hold" className="text-sm font-semibold">
            Must hold (red error if broken)
          </h3>
          <RuleTable rules={MUST_HOLD} caption="Rules that must hold" />
        </section>
        <section aria-labelledby="preferences" className="flex flex-col gap-2">
          <h3 id="preferences" className="text-sm font-semibold">
            Preferences (grey note if missed)
          </h3>
          <RuleTable rules={PREFERENCES} caption="Preferences" />
        </section>
        <section aria-labelledby="who-wins" className="flex flex-col gap-2">
          <h3 id="who-wins" className="text-sm font-semibold">
            When rules pull against each other: which one wins
          </h3>
          <p className="text-muted-foreground text-sm">
            For each person&apos;s weekly off the engine scores every day of the week and picks the
            cheapest. The costs are set so that a higher line outweighs the lines below it. The same
            scores in the same order give the same roster every time.
          </p>
          <ol className="divide-y rounded-lg border text-sm">
            {WHO_WINS.map(([what, cost, why], index) => (
              <li key={what} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-3 py-2">
                <span className="text-muted-foreground w-4 tabular-nums">{index + 1}</span>
                <span className="font-medium">{what}</span>
                <span className="bg-muted rounded px-1.5 font-mono text-xs">cost {cost}</span>
                <span className="text-muted-foreground">{why}</span>
              </li>
            ))}
          </ol>
        </section>
      </CardContent>
    </Card>
  );
}
