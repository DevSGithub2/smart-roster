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
      <GuideIdea />
      <Suspense fallback={<Skeleton className="h-96 rounded-xl" aria-label="Loading the tour" />}>
        <GuideTour />
      </Suspense>
      <GuideEngine />
      <GuideRules />
      <GuideFairness />
      <GuideChanges />
      <GuideGlossary />
    </PageShell>
  );
}
