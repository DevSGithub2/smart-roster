// [BACKEND · secrets]
// What: Reads and checks the secret environment variables (Supabase URL and key, optional Groq key).
// Why:  Secrets stay on the server (import 'server-only' blocks them from the browser), and a
//       missing key fails with a clear message.

import "server-only";
import { z } from "zod";

// The shape we expect: a valid URL, a key of at least 20 characters, and the optional Groq key and
// model for "AI suggestion" (without a key the button explains how to set it up).
// Server-only environment variables. Never prefix these with NEXT_PUBLIC_ (CLAUDE.md §10).
const serverEnvSchema = z.object({
  SUPABASE_URL: z.url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
  GROQ_API_KEY: z.string().optional(),
  GROQ_MODEL: z.string().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

// Checked once, then remembered for the rest of the server's life.
let cached: ServerEnv | undefined;

/**
 * Validated lazily (on first use, not at import) so `next build` works without secrets
 * and a missing key fails with a clear message instead of a vague Supabase error.
 */
export function serverEnv(): ServerEnv {
  if (cached) return cached;
  // safeParse checks process.env against the schema without throwing. On failure we list the NAMES
  // of the missing variables, never their values.
  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const missing = parsed.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`Invalid server environment variables: ${missing}. See .env.example.`);
  }
  cached = parsed.data;
  return cached;
}
