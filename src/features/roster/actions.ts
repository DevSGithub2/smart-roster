// [BRIDGE · server actions (browser -> server)]
// What: The functions the roster buttons call: generate, validate, publish, edit a cell, assign
//       cover, give a day off, find the days off that fix an error, ask the AI about an error.
//       They run on the server.
// Why:  This is the door from the browser into the backend. Each one checks its input with Zod,
//       calls a service, records the result in the activity log (notification bell), and
//       refreshes the pages.

"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import {
  generateMonth,
  publishMonth,
  RosterActionError,
  validateMonth,
  type GenerateSummary,
  type PublishOutcome,
  type ValidateSummary,
} from "@/server/services/rosterService";
import { assignCover, editCell, giveDayOff, type EditImpact } from "@/server/services/editService";
import { recordActivity } from "@/server/services/activityService";
import { findDaysOff, type DayOffView } from "@/server/services/overviewService";
import { suggestWithAi } from "@/server/services/aiService";
import {
  fixAllErrors,
  previewFixAll,
  type FixAllPreview,
  type FixAllResult,
} from "@/server/services/fixAllService";
import {
  aiSuggestionSchema,
  assignCoverSchema,
  cellEditSchema,
  dayOffSchema,
  findDaysOffSchema,
  fixAllSchema,
  monthSchema,
  publishSchema,
} from "./schema";

// Server actions behind the header's Generate / Validate / Publish buttons. Each one validates its
// input, calls the service, refreshes every page (all views read the roster), and returns a
// plain result: friendly text for the manager, technical detail only in the server log.

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

// Shared wrapper for every action: do the work, refresh all pages on success (unless the action
// only reads), and turn any failure into a friendly message. RosterActionError messages are safe to
// show; anything else is logged on the server and replaced with a general sentence.
async function run<T>(
  label: string,
  work: () => Promise<T>,
  refresh = true,
): Promise<ActionResult<T>> {
  try {
    const data = await work();
    if (refresh) revalidatePath("/", "layout");
    return { ok: true, data };
  } catch (error) {
    if (error instanceof RosterActionError) return { ok: false, error: error.message };
    console.error(`[roster] ${label} failed:`, error);
    return { ok: false, error: `Could not ${label} the roster. Please try again.` };
  }
}

// The UI always sends a clean month (parseMonth), so only a hand-made request can fail here.
const invalidInput = {
  ok: false,
  error: "That request is not valid. Reload the page and try again.",
} as const;

// Generate: check the month, then build and save a draft (rosterService.generateMonth).
export async function generateRosterAction(month: string): Promise<ActionResult<GenerateSummary>> {
  const parsed = monthSchema.safeParse(month);
  if (!parsed.success) return invalidInput;
  // After the work, record it for the notification bell (recordActivity never throws).
  return run("generate", async () => {
    const summary = await generateMonth(parsed.data);
    await recordActivity({ kind: "generate", month: parsed.data, summary });
    return summary;
  });
}

// Validate: re-check the saved roster against today's data and save the conflicts.
export async function validateRosterAction(month: string): Promise<ActionResult<ValidateSummary>> {
  const parsed = monthSchema.safeParse(month);
  if (!parsed.success) return invalidInput;
  return run("validate", async () => {
    const summary = await validateMonth(parsed.data);
    await recordActivity({ kind: "validate", month: parsed.data, summary });
    return summary;
  });
}

// Publish: confirmErrors is true only after the manager accepted the warning dialog.
export async function publishRosterAction(input: {
  month: string;
  confirmErrors: boolean;
}): Promise<ActionResult<PublishOutcome>> {
  const parsed = publishSchema.safeParse(input);
  if (!parsed.success) return invalidInput;
  return run("publish", async () => {
    const outcome = await publishMonth(parsed.data.month, parsed.data.confirmErrors);
    // "needs_confirmation" published nothing, so there is nothing to record yet.
    if (outcome.status === "published") {
      await recordActivity({
        kind: "publish",
        month: parsed.data.month,
        errors: outcome.errors,
        compOffs: outcome.compOffs,
      });
    }
    return outcome;
  });
}

// Edit one roster cell (E7). The input is `unknown` because anything could arrive from the browser;
// Zod turns it into a typed object or rejects it.
export async function editCellAction(input: unknown): Promise<ActionResult<EditImpact>> {
  const parsed = cellEditSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message ?? invalidInput.error };
  const { month, ...edit } = parsed.data;
  return run("edit", async () => {
    const impact = await editCell(month, edit);
    await recordActivity({
      kind: "edit",
      month,
      employeeId: edit.employeeId,
      date: edit.date,
      status: edit.status,
      impact,
    });
    return impact;
  });
}

// Apply a suggested cover person to a gap (F1).
export async function assignCoverAction(input: unknown): Promise<ActionResult<EditImpact>> {
  const parsed = assignCoverSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message ?? invalidInput.error };
  const { month, rosterVersion, employeeId, date, brandProcessId } = parsed.data;
  return run("update", async () => {
    const impact = await assignCover(month, rosterVersion, employeeId, date, brandProcessId);
    await recordActivity({ kind: "cover", month, employeeId, brandProcessId, date, impact });
    return impact;
  });
}

// "Fix all", step 1: the plan in words, for the manager to read before anything is saved. Read only.
export async function previewFixAllAction(month: string): Promise<ActionResult<FixAllPreview>> {
  const parsed = monthSchema.safeParse(month);
  if (!parsed.success) return invalidInput;
  return run("plan fixes for", () => previewFixAll(parsed.data), false);
}

// "Fix all", step 2: the manager confirmed. The plan is made again from today's data and saved as
// hand edits; a page older than the roster is refused (version check). Recorded for the bell.
export async function fixAllAction(input: unknown): Promise<ActionResult<FixAllResult>> {
  const parsed = fixAllSchema.safeParse(input);
  if (!parsed.success) return invalidInput;
  const { month, rosterVersion } = parsed.data;
  return run("fix", async () => {
    const result = await fixAllErrors(month, rosterVersion);
    await recordActivity({
      kind: "fixAll",
      month,
      fixed: result.fixed,
      left: result.left,
      cells: result.cells,
    });
    return result;
  });
}

// Give someone a day off, with the engine's chosen people covering their work: the one-click fix
// for "too many days in a row" or "weekly off missing". Recorded like a cell edit (set to weekly off).
export async function giveDayOffAction(input: unknown): Promise<ActionResult<EditImpact>> {
  const parsed = dayOffSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message ?? invalidInput.error };
  const { month, rosterVersion, employeeId, date } = parsed.data;
  return run("update", async () => {
    const impact = await giveDayOff(month, rosterVersion, employeeId, date);
    await recordActivity({ kind: "edit", month, employeeId, date, status: "WEEKLY_OFF", impact });
    return impact;
  });
}

// The days off that would fix a rest-rule error, each with who covers the work (read only: nothing
// is saved, recorded or refreshed). Asked for when the manager opens "Fix it: choose a day off".
export async function findDaysOffAction(input: unknown): Promise<ActionResult<DayOffView[]>> {
  const parsed = findDaysOffSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message ?? invalidInput.error };
  const { month, employeeId, type, date } = parsed.data;
  return run("check", () => findDaysOff(month, employeeId, type, date), false);
}

// "AI suggestion" for one conflict (optional, PDF §6): read only, so nothing is refreshed. The AI
// explains and recommends; it never changes the roster.
export async function aiSuggestionAction(input: unknown): Promise<ActionResult<string>> {
  const parsed = aiSuggestionSchema.safeParse(input);
  if (!parsed.success) return invalidInput;
  const { month, key } = parsed.data;
  // The visitor's IP address (set by Vercel), only to count their AI requests; never stored.
  const forwarded = (await headers()).get("x-forwarded-for");
  const visitor = forwarded?.split(",")[0]?.trim() || "unknown";
  return run("get an AI suggestion for", () => suggestWithAi(month, key, visitor), false);
}
