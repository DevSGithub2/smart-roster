// [BRIDGE · server actions (browser -> server)]
// What: The functions the roster buttons call: generate, validate, publish, edit a cell, assign
//       cover. They run on the server.
// Why:  This is the door from the browser into the backend. Each one checks its input with Zod,
//       calls a service, and refreshes the pages.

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
import { assignCoverSchema, cellEditSchema, monthSchema, publishSchema } from "./schema";

// Server actions behind the header's Generate / Validate / Publish buttons. Each one validates its
// input, calls the service, refreshes every page (all views read the roster), and returns a
// plain result: friendly text for the manager, technical detail only in the server log.

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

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

export async function generateRosterAction(month: string): Promise<ActionResult<GenerateSummary>> {
  const parsed = monthSchema.safeParse(month);
  if (!parsed.success) return invalidInput;
  return run("generate", () => generateMonth(parsed.data));
}

export async function validateRosterAction(month: string): Promise<ActionResult<ValidateSummary>> {
  const parsed = monthSchema.safeParse(month);
  if (!parsed.success) return invalidInput;
  return run("validate", () => validateMonth(parsed.data));
}

export async function publishRosterAction(input: {
  month: string;
  confirmErrors: boolean;
}): Promise<ActionResult<PublishOutcome>> {
  const parsed = publishSchema.safeParse(input);
  if (!parsed.success) return invalidInput;
  return run("publish", () => publishMonth(parsed.data.month, parsed.data.confirmErrors));
}

export async function editCellAction(input: unknown): Promise<ActionResult<EditImpact>> {
  const parsed = cellEditSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message ?? invalidInput.error };
  const { month, ...edit } = parsed.data;
  return run("edit", () => editCell(month, edit));
}

export async function assignCoverAction(input: unknown): Promise<ActionResult<EditImpact>> {
  const parsed = assignCoverSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message ?? invalidInput.error };
  const { month, employeeId, date, brandProcessId } = parsed.data;
  return run("update", () => assignCover(month, employeeId, date, brandProcessId));
}
