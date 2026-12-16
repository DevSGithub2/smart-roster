import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { serverEnv } from "@/server/env";

let client: SupabaseClient | undefined;

/**
 * The one Supabase client for the whole app. Uses the service-role key, which bypasses RLS,
 * so it must only ever run on the server: the "server-only" import makes the build fail if a
 * client component imports this file.
 */
export function db(): SupabaseClient {
  if (client) return client;
  const env = serverEnv();
  client = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    // No user sessions: the server acts as the operations manager (ASSUMPTIONS P1).
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
