// [BRIDGE · input validation (Zod)]
// What: Zod rules for the roster actions' inputs: the month, a publish request, a cell edit, an
//       assign-cover request, a give-a-day-off request, a find-days-off request.
// Why:  Never trust what the browser sends (CLAUDE.md §10).

import { z } from "zod";
import { isMonthKey } from "@/lib/month";

// Inputs of the roster actions. The server re-checks them even though the UI only sends valid values
// (CLAUDE.md §10): a server action is a public endpoint anyone can call.

export const monthSchema = z
  .string()
  .refine(isMonthKey, { message: "Month must look like 2027-01." });

export const publishSchema = z.object({
  month: monthSchema,
  /** The manager has seen the open errors and wants to publish anyway (CLAUDE.md §8 step 7). */
  confirmErrors: z.boolean(),
});

// The roster version the page was drawn from (rosters.version). The server refuses an edit if the
// roster has changed since, so two managers cannot overwrite each other unseen.
const rosterVersion = z.number().int().positive();

// The six statuses a cell may be set to (the same as the database enum).
const STATUSES = ["WORK", "WEEKLY_OFF", "LEAVE", "COMP_OFF", "HOLIDAY", "UNAVAILABLE"] as const;

/** A manager's edit of one roster cell (E7). Only WORK cells carry brand-processes. */
export const cellEditSchema = z
  .object({
    month: monthSchema,
    rosterVersion,
    employeeId: z.uuid(),
    date: z.iso.date(),
    status: z.enum(STATUSES),
    brandProcessIds: z.array(z.uuid()).max(20),
  })
  .refine((v) => v.date.startsWith(v.month), { error: "That day is not in the selected month." });

/** "Apply suggestion": a suggested person covers a brand-process on a day (F1). */
export const assignCoverSchema = z
  .object({
    month: monthSchema,
    rosterVersion,
    employeeId: z.uuid(),
    date: z.iso.date(),
    brandProcessId: z.uuid(),
  })
  .refine((v) => v.date.startsWith(v.month), { error: "That day is not in the selected month." });

/** "Fix all": the month and the roster version the manager's preview was drawn from. */
export const fixAllSchema = z.object({ month: monthSchema, rosterVersion });

/** "Give a day off": the fix for too many days in a row or a missing weekly off. */
export const dayOffSchema = z
  .object({
    month: monthSchema,
    rosterVersion,
    employeeId: z.uuid(),
    date: z.iso.date(),
  })
  .refine((v) => v.date.startsWith(v.month), { error: "That day is not in the selected month." });

/** "Fix it: choose a day off": which error to find days off for (read only, changes nothing). */
export const findDaysOffSchema = z
  .object({
    month: monthSchema,
    employeeId: z.uuid(),
    type: z.enum(["TOO_MANY_CONSECUTIVE_DAYS", "WEEKLY_OFF_MISSING"]),
    date: z.iso.date(),
  })
  .refine((v) => v.date.startsWith(v.month), { error: "That day is not in the selected month." });

/**
 * "AI suggestion": which conflict to explain. Only its key travels from the browser (the server
 * looks the conflict up itself), capped in length like every other input (CLAUDE.md §10).
 */
export const aiSuggestionSchema = z.object({
  month: monthSchema,
  key: z.string().min(1).max(300),
});
