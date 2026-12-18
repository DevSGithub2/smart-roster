// [FRONTEND · server component]
// What: A short guide at the top of the Holidays and Leaves pages: the five kinds of day off, who
//       each one is for, and where it is entered.
// Why:  A public holiday is company-wide and a leave is for one person, which is not obvious from
//       the menu (Dev asked "how do I assign a holiday to my employee?"). The guide answers that on
//       the page itself (R3, ASSUMPTIONS T4, E1, L1–L5). It is plain text: no data, no clicks.

import { CalendarOff, Coffee, Flag, Repeat, UserX, type LucideIcon } from "lucide-react";

// One row per kind of day off. `who` is who it applies to; `how` says where it is entered and what
// the roster does with it. Weekly offs come first because they need no entry at all.
const KINDS: { icon: LucideIcon; name: string; who: string; how: string }[] = [
  {
    icon: Repeat,
    name: "Weekly off",
    who: "Everyone, automatic",
    how: "Generate gives each person their weekly off, on their preferred day when clients allow. Nothing to enter; set the count and preferred day on the Employees page.",
  },
  {
    icon: Flag,
    name: "Public holiday",
    who: "Everyone, by brand",
    how: "Add the date on the Holidays page. Brands that close on holidays give their people the day off; 365-day brands stay open, and whoever works earns a comp-off. To give only one person a day off, add a leave instead.",
  },
  {
    icon: CalendarOff,
    name: "Leave",
    who: "One person, full days",
    how: "Add it on the Leaves page with status Approved (pending and rejected leave is ignored). Best added before Generate; added later, the Overview shows the gaps it opens straight away.",
  },
  {
    icon: Coffee,
    name: "Comp-off",
    who: "One person, owed for holiday work",
    how: "Credited when a roster is published. Set “use on” on the Leaves page to book the day off.",
  },
  {
    icon: UserX,
    name: "Unavailable day",
    who: "One person, one day",
    how: "For training, an outage and the like. Added on the Leaves page and treated like leave.",
  },
];

/** Which kind of day off to use, and where to enter it. */
export function DaysOffGuide(): React.ReactElement {
  return (
    <section aria-labelledby="days-off-guide" className="bg-card rounded-xl border px-4 py-3">
      <h2 id="days-off-guide" className="text-sm font-medium">
        Which kind of day off?
      </h2>
      {/* A description list: each kind (term) with who it is for and how it works. One column on
          phones, more on wider screens. */}
      <dl className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {KINDS.map(({ icon: Icon, name, who, how }) => (
          <div key={name} className="text-sm">
            <dt className="flex items-center gap-1.5 font-medium">
              <Icon className="size-3.5 shrink-0" aria-hidden />
              {name}
            </dt>
            <dd className="text-muted-foreground mt-0.5">
              <span className="text-foreground">{who}.</span> {how}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
