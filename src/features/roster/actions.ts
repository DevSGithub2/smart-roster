// [BRIDGE · server actions (browser -> server)]
// What: The functions the roster buttons call: generate, validate, publish, edit a cell, assign
//       cover. They run on the server.
// Why:  This is the door from the browser into the backend. Each one checks its input with Zod,
//       calls a service, records the result in the activity log (notification bell), and
//       refreshes the pages.

"use server";

import { revalidatePath } from "next/cache";
import {
  generateMonth,
  publishMonth,
  RosterActionError,
  validateMonth,
  type GenerateSummary,
  type PublishOutcome,
  type ValidateSummary,
} from "@/server/services/rosterService";
import { editCell, assignCover, type EditImpact } from "@/server/services/editService";
import { recordActivity } from "@/server/services/activityService";
import { assignCoverSchema, cellEditSchema, monthSchema, publishSchema } from "./schema";

// Server actions behind the header's Generate / Validate / Publish buttons. Each one validates its
// input, calls the service, refreshes every page (all views read the roster), and returns a
// plain result: friendly text for the manager, technical detail only in the server log.

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

// Shared wrapper for every action: do the work, refresh all pages on success, and turn any failure
// into a friendly message. RosterActionError messages are safe to show; anything else is logged on
// the server and replaced with a general sentence.
async function run<T>(label: string, work: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    const data = await work();
    revalidatePath("/", "layout");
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
