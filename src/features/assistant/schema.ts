// [BACKEND · validation]
// What: The shape a question to the roster assistant must have: a month, the new question, and the
//       last few turns of the chat, each with a length cap.
// Why:  CLAUDE.md §10: every input is checked on the server with Zod, and the AI endpoint caps its
//       input size, so a visitor can't send a huge or malformed request.

import { z } from "zod";
import { MAX_HISTORY_TURNS, MAX_QUESTION_CHARS } from "@/lib/ai/assistantPrompt";
import { monthSchema } from "@/features/roster/schema";

export const askAssistantSchema = z.object({
  month: monthSchema,
  question: z.string().trim().min(1).max(MAX_QUESTION_CHARS),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(2000),
      }),
    )
    .max(MAX_HISTORY_TURNS),
});
