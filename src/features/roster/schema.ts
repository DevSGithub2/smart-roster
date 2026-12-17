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
