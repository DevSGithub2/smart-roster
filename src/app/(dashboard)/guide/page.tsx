// [FRONTEND · page]
// What: URL /guide: how the Smart Roster works in plain words: the idea in one picture, a 5-minute
//       tour of the demo month with a button to each place, how the engine decides, every rule
//       exactly (and which wins a clash), how work is shared fairly, what happens on each change,
//       and a glossary.
// Why:  So anyone can use the app, and explain it, without a walkthrough (CLAUDE.md §12: easy to
//       understand; PDF §10: the reviewer must see the scheduling problem solved).

import type { Metadata } from "next";
import { Suspense } from "react";
import { GuideEngine, GuideGlossary, GuideIdea } from "@/components/guide/GuideBasics";
import { GuideChanges, GuideFairness } from "@/components/guide/GuideChanges";
import { GuideRules } from "@/components/guide/GuideRules";
import { GuideTour } from "@/components/guide/GuideTour";
import { PageShell } from "@/components/layout/PageShell";
import { Skeleton } from "@/components/ui/skeleton";

// The sections, in page order: the "On this page" links jump straight to one, so nobody has to
// scroll through the whole Guide to find it.
const SECTIONS = [
  ["idea", "The idea"],
  ["tour", "5-minute tour"],
  ["engine", "How the roster is made"],
  ["rules", "The rules, precisely"],
  ["fairness", "Sharing work fairly"],
  ["changes", "When something changes"],
  ["words", "Words and symbols"],
] as const;

// The browser tab title for this page.
export const metadata: Metadata = { title: "Guide" };

// The text parts need no data and show at once; the tour looks up brand and person links in the
// database, so it loads inside Suspense behind a skeleton.
export default function GuidePage(): React.ReactElement {
  return (
    <PageShell
      title="Guide"
      description="What this app does, how it decides, and where to see each part working."
    >
      <nav aria-label="On this page" className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">On this page:</span>
        {SECTIONS.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="hover:bg-muted rounded-full border px-3 py-1">
            {label}
          </a>
        ))}
      </nav>
      {/* scroll-mt: a jump lands with the section's title below the top bar, not under it. */}
      <div id="idea" className="scroll-mt-20">
        <GuideIdea />
      </div>
      <div id="tour" className="scroll-mt-20">
        <Suspense fallback={<Skeleton className="h-96 rounded-xl" aria-label="Loading the tour" />}>
          <GuideTour />
        </Suspense>
      </div>
      <div id="engine" className="scroll-mt-20">
        <GuideEngine />
      </div>
      <div id="rules" className="scroll-mt-20">
        <GuideRules />
      </div>
      <div id="fairness" className="scroll-mt-20">
        <GuideFairness />
      </div>
      <div id="changes" className="scroll-mt-20">
        <GuideChanges />
      </div>
      <div id="words" className="scroll-mt-20">
        <GuideGlossary />
      </div>
    </PageShell>
  );
}
