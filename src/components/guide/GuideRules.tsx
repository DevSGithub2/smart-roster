// [FRONTEND · server component]
// What: The Guide's precise rule book: every rule that must hold (a red error if broken) and every
//       preference (a grey note), each with its exact value, where to change it, and what the app
//       shows when it cannot be met; then the order in which the engine settles a clash.
// Why:  PDF §3B–§3D and §5: the manager and the reviewer should be able to read exactly what the
//       engine enforces and why one rule beats another. Text only, so it shows at once.

import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MUST_HOLD, PREFERENCES, WHO_WINS, type Rule } from "@/lib/rules/ruleBook";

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
