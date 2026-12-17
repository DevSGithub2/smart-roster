// [BACKEND · Supabase database access]
// What: Creates the one Supabase client, using the URL and secret key from env.ts.
// Why:  Every database query goes through this client; the secret key never leaves the server.

import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/server/db/database.types";
import { serverEnv } from "@/server/env";

/** Typed client: table names, columns and enums are checked against the live schema. */
export type Db = SupabaseClient<Database>;

// Created on first use and then reused, so the whole server shares one client.
let client: Db | undefined;

/**
 * The one Supabase client for the whole app. Uses the service-role key, which bypasses RLS,
 * so it must only ever run on the server: the "server-only" import makes the build fail if a
 * client component imports this file.
 */
export function db(): Db {
  if (client) return client;
  const env = serverEnv();
  // Connect with the project URL and the secret service-role key, both read and checked by env.ts.
  client = createClient<Database>(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    // No user sessions: the server acts as the operations manager (ASSUMPTIONS P1).
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
