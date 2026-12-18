// [FRONTEND · server component]
// What: Two Guide cards. "Sharing work fairly": how the engine spreads offs and backup days between
//       people and brands. "When something changes": each kind of change after a roster exists,
//       what the app does by itself, and what the manager does.
// Why:  PDF §3F (handle changes without a manual rebuild) and §6 (fair distribution), in words a
//       manager or reviewer can check against the screens. Text only, so it shows at once.

import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

// How work is spread, in the order the engine applies each idea.
const FAIRNESS = [
  [
    "Hardest-to-place people first",
    "Each week, people with their own brands choose their off before floaters and pod leads, who must stay free for gaps. Among them, whoever has the fewest days that cost the client nothing chooses first, so the flexible don't take the only good day.",
  ],
  [
    "Co-workers rest on different days",
    "Two people on the same brand-process are steered to different off days, so the brand is never left with nobody.",
  ],
  [
    "Scarcest work first",
    "Each day, the brand-process with the fewest free people is staffed first, so someone who could do two jobs is not used up on the one that had other options.",
  ],
  [
    "Backups take turns",
    "When a gap needs a backup, floaters are asked first, then agents, then pod leads. Within each group, the one called in the fewest days so far this month goes first.",
  ],
  [
    "Rest is protected",
    "Nobody works more than the days-in-a-row limit, and a backup is never called in on their own weekly off, leave or comp-off.",
  ],
] as const;

type Change = { change: string; app: string; you: string };

// Each change after generation: the app never rewrites the roster behind the manager's back; it
// re-checks the saved roster and shows what the change caused, with a fix.
const CHANGES: Change[] = [
  {
    change: "Leave approved for someone already rostered",
    app: "On the next page load their days show as leave. Any brand they leave uncovered gets a red error that names the people free to cover.",
    you: "Press Assign on the person you choose (or Generate again).",
  },
  {
    change: "Leave cancelled or rejected",
    app: "Those days free up again: shown as working with nothing assigned (or a holiday). If that makes a run too long, an error says so.",
    you: "Use them to cover a gap, or Give day off.",
  },
  {
    change: "Someone unavailable for a day",
    app: "Treated exactly like a one-day leave.",
    you: "Same as leave.",
  },
  {
    change: "One of three people on a brand away",
    app: "The check counts the two left against the minimum: no error if they still meet it, an error with candidates if not.",
    you: "Only act if it says the brand is short.",
  },
  {
    change: "One person away from several brands",
    app: "Each brand left short gets its own error with cover suggestions, and one more line names the person and every brand they affect (a red error if two or more are left short).",
    you: "Fix each brand; one backup may cover more than one.",
  },
  {
    change: "A brand needs more people (new minimum or sale day)",
    app: "Days now short are flagged as under minimum staff, with who could join.",
    you: "Assign, or Generate again to re-plan the month.",
  },
  {
    change: "New brand, process, person or assignment",
    app: "Checked at once against the saved roster; used by the next Generate.",
    you: "Generate again when you are ready.",
  },
  {
    change: "You edit a cell on the roster",
    app: "Saved and re-checked at once; you see how many problems appeared and were solved. Generate again keeps your edit.",
    you: "Nothing more, unless it created an error.",
  },
  {
    change: "Publishing with errors still open",
    app: "Asks you to confirm and marks the roster published with errors. Any later edit makes it a draft again.",
    you: "Fix first, or confirm on purpose.",
  },
];

/** How the engine keeps the work spread evenly. */
export function GuideFairness(): React.ReactElement {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Sharing work fairly</h2>
        </CardTitle>
        <CardDescription>
          Coverage comes first, then the work is spread so no one person or brand carries the month.
          You can check the result on the{" "}
          <Link href="/" className="text-primary hover:underline">
            Overview
          </Link>{" "}
          under <em>Fair share of work</em>.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-3 text-sm md:grid-cols-2">
          {FAIRNESS.map(([title, detail]) => (
            <li key={title} className="rounded-lg border p-3">
              <p className="font-medium">{title}</p>
              <p className="text-muted-foreground mt-1">{detail}</p>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

/** Each change after a roster exists: what the app does, and what the manager does. */
export function GuideChanges(): React.ReactElement {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>When something changes</h2>
        </CardTitle>
        <CardDescription>
          Rosters change all month. Nothing is rebuilt by hand and nothing is changed behind your
          back: the saved roster is re-checked every time a page loads, and every problem it finds
          comes with a fix.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <caption className="sr-only">What happens after each kind of change</caption>
            <thead className="bg-muted/50 text-muted-foreground text-left text-xs">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">
                  The change
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  What the app does
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  What you do
                </th>
              </tr>
            </thead>
            <tbody>
              {CHANGES.map((c) => (
                <tr key={c.change} className="border-t align-top">
                  <th scope="row" className="px-3 py-2 text-left font-medium">
                    {c.change}
                  </th>
                  <td className="text-muted-foreground px-3 py-2">{c.app}</td>
                  <td className="px-3 py-2">{c.you}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
