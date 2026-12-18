// [BACKEND · service]
// What: "Fix all" on the Overview: a preview of the engine's plan (planFixAll) in words, saved
//       nothing; then, once the manager confirms, the same plan worked out again from today's data
//       and saved as ordinary hand edits through the path every edit uses.
// Why:  PDF §3C/§3D: resolve what can be resolved automatically and flag the rest, with the manager
//       in control: they see every change before it is saved, and the version check refuses a plan
//       made from a page that is out of date.

import "server-only";
import { formatMonth, type MonthKey } from "@/lib/month";
import { formatDay } from "@/lib/scheduler/dates";
import { planFixAll, type FixStep } from "@/lib/scheduler/fixAll";
import type { SchedulerInput } from "@/lib/scheduler/types";
import { loadSchedulerInput } from "@/server/db/monthData";
import { getRoster, getRosterEntries } from "@/server/db/rosters";
import { applyChanges, type EditImpact } from "./editService";
import { RosterActionError } from "./rosterService";

export type FixAllPreview = {
  /** The roster version this plan was made from; sent back with the confirmation. */
  rosterVersion: number;
  errorsBefore: number;
  steps: { day: string; change: string; fixes: string }[];
  /** Errors no fix can clear without creating another: left for the manager. */
  remaining: { day: string; message: string }[];
};

export type FixAllResult = EditImpact & { fixed: number; left: number; cells: number };

/** The plan in words: who covers what, or who gets which day off. */
function describe(input: SchedulerInput, step: FixStep): string {
  const name = (id: string): string => input.employees.find((e) => e.id === id)?.name ?? "Someone";
  const bp = (id: string): string => {
    const found = input.brandProcesses.find((b) => b.id === id);
    return found ? `${found.brandName} · ${found.processCode}` : "a brand-process";
  };
  if (step.kind === "cover") return `${name(step.employeeId)} covers ${bp(step.brandProcessId)}`;
  const covers = step.covers.map((c) => `${name(c.employeeId)} covers ${bp(c.brandProcessId)}`);
  return `${name(step.employeeId)} gets the day off${covers.length ? `; ${covers.join(", ")}` : ""}`;
}

/** What Fix all would do now. Saves nothing. */
export async function previewFixAll(month: MonthKey): Promise<FixAllPreview> {
  const roster = await getRoster(month);
  if (!roster) throw new RosterActionError(`There is no roster for ${formatMonth(month)} yet.`);
  const [input, entries] = await Promise.all([
    loadSchedulerInput(month),
    getRosterEntries(roster.id),
  ]);
  const plan = planFixAll(input, entries);
  return {
    rosterVersion: roster.version,
    errorsBefore: plan.errorsBefore,
    steps: plan.steps.map((s) => ({
      day: formatDay(s.date),
      change: describe(input, s),
      fixes: s.fixes,
    })),
    remaining: plan.remaining.map((c) => ({ day: formatDay(c.date), message: c.message })),
  };
}

/** Apply the plan, worked out again from today's data, as hand edits; report what it did. */
export async function fixAllErrors(month: MonthKey, rosterVersion: number): Promise<FixAllResult> {
  let fixed = 0;
  let left = 0;
  let cells = 0;
  const impact = await applyChanges(month, rosterVersion, (input, entries) => {
    const plan = planFixAll(input, entries);
    if (plan.changes.length === 0) {
      throw new RosterActionError(
        "Nothing can be fixed automatically: each open error needs your decision (see its How to fix).",
      );
    }
    fixed = plan.errorsBefore - plan.remaining.length;
    left = plan.remaining.length;
    cells = plan.changes.length;
    return plan.changes;
  });
  return { ...impact, fixed, left, cells };
}
