// [FRONTEND · server component]
// What: "Try it": a numbered tour of the demo month. Each stop says what it shows, which part of the
//       brief it answers, what to look for, and has a button that opens the exact page.
// Why:  So anyone (a reviewer, a new manager, Dev in the demo video) can see every requirement
//       working in a few minutes without knowing where things are. The brand and person links are
//       looked up by name in the database, so they still work if the demo data is reset.

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { rosterHref } from "@/lib/roster/links";
import { loadDirectory } from "@/server/services/adminData";

// The demo scenarios are built into January 2027 (ASSUMPTIONS §9).
const DEMO_MONTH = "2027-01";

type Stop = { title: string; ids: string; look: string; href: string; go: string };

/** The tour, in the order a reviewer would naturally try things. */
export async function GuideTour(): Promise<React.ReactElement> {
  // Brand and person pages by name; a missing one (renamed or removed) falls back to the company
  // roster, so a link never leads to "not found".
  const dir = await loadDirectory();
  const brand = (name: string): string => {
    const found = dir.brands.find((b) => b.name === name);
    return found ? rosterHref({ kind: "brand", id: found.id }, DEMO_MONTH) : roster;
  };
  const person = (name: string): string => {
    const found = dir.employees.find((e) => e.name === name);
    return found ? rosterHref({ kind: "employee", id: found.id }, DEMO_MONTH) : roster;
  };
  const roster = rosterHref({ kind: "company" }, DEMO_MONTH);
  const overview = `/?month=${DEMO_MONTH}`;

  const stops: Stop[] = [
    {
      title: "Generate the month",
      ids: "C1–C4",
      look: "Press Generate at the top right. In a fraction of a second the whole month is planned: who works, who is off, and how much of the required cover is met.",
      href: overview,
      go: "Open the Overview",
    },
    {
      title: "Two calendars in one brand",
      ids: "B1–B4, B7",
      look: "Saffron Kitchen runs customer support (CS) every day, but abandoned-cart work (ACC) is closed on Sundays and public holidays: those days show a dot (·) in its coverage row.",
      href: brand("Saffron Kitchen"),
      go: "Saffron Kitchen",
    },
    {
      title: "More people on certain days",
      ids: "B5",
      look: "Orbit Audio needs both of its people on Saturdays. Look at the Saturday columns: both are working.",
      href: brand("Orbit Audio"),
      go: "Orbit Audio",
    },
    {
      title: "A gap, and the fix in one click",
      ids: "F1, D1, D3, D8",
      look: "Inkwell Books has one person and no backup, so on Tanvi's weekly off nobody covers it. Each red error says why, how to fix it, and who is free. Press Fix it, then Assign, or Fix all to clear every error in one go.",
      href: overview,
      go: "See the errors",
    },
    {
      title: "Too many days in a row",
      ids: "D6, E9",
      look: "Nikhil Verma works 8 days in a row (2–9 Jan). On the Overview, Fix it offers days off, each with someone covering Nikhil's work that day. Press Give day off, and this roster shows the new day off.",
      href: person("Nikhil Verma"),
      go: "Nikhil's roster",
    },
    {
      title: "One of three people away",
      ids: "F2",
      look: "Kora Activewear has three people on three processes. Vikram is on leave 11–13 Jan (L): Ananya covers CS on top of ACC (ACC+1), so every coverage row stays ✓.",
      href: brand("Kora Activewear"),
      go: "Kora Activewear",
    },
    {
      title: "A change after the roster exists",
      ids: "F3, R8",
      look: "Add an approved leave for Priya Sharma on 20 Jan. Nothing is rebuilt: back on the Overview, Lumen Skincare's new gaps appear at once, with people who can cover.",
      href: `/leaves?month=${DEMO_MONTH}`,
      go: "Leaves & comp-offs",
    },
    {
      title: "Find anyone in seconds",
      ids: "E6, A5",
      look: 'Every long list is a searchable dropdown: click it, type a few letters and press Enter, or scroll and click. On the roster, pick Brand view, then type "kora" in the brand box. On the Manage pages, the search box and the long filters (All employees, All brands) work the same way.',
      href: roster,
      go: "Open the roster",
    },
    {
      title: "Edit any cell, see the impact",
      ids: "E7, R7",
      look: "Click any cell in a roster, change it, and press Save. The same checker runs again and the message says exactly what the edit fixed and what it broke.",
      href: roster,
      go: "Open the roster",
    },
    {
      title: "Client needs beat wishes",
      ids: "D7",
      look: "Open the grey Notes under the errors. Nisha Thakur prefers Saturdays off, but Orbit Audio needs two people on Saturdays, so the client wins and the note records why.",
      href: overview,
      go: "See the notes",
    },
    {
      title: "Publish",
      ids: "R6, D8",
      look: "Publish makes the roster official. With red errors still open it asks you to confirm, so an invalid roster is never published by accident. Fix them all and it publishes cleanly.",
      href: overview,
      go: "Back to the Overview",
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Try it: a 5-minute tour of the demo month</h2>
        </CardTitle>
        <CardDescription>
          Every stop is built into January 2027. If something looks different, someone has changed
          the data: press <strong>Reset demo data</strong> on the Overview. The badge shows which
          part of the brief it answers.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="grid gap-3 lg:grid-cols-2">
          {stops.map((stop, index) => (
            <li key={stop.title} className="flex gap-3 rounded-lg border p-3">
              <span
                aria-hidden
                className="bg-primary/10 text-primary flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
              >
                {index + 1}
              </span>
              <div className="flex min-w-0 flex-col gap-1.5 text-sm">
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  {stop.title}
                  <Badge variant="outline" className="font-normal">
                    {stop.ids}
                  </Badge>
                </p>
                <p className="text-muted-foreground">{stop.look}</p>
                <Link
                  href={stop.href}
                  className="text-primary inline-flex w-fit items-center gap-1 text-xs font-medium hover:underline"
                >
                  {stop.go}
                  <ArrowRight className="size-3" aria-hidden />
                </Link>
              </div>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
