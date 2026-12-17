// [DEMO DATA]
// Loads the demo dataset into the linked Supabase project, replacing ALL existing data.
// Usage: npm run db:seed   (reads SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY from .env.local)
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/server/db/database.types";
import { buildSeed } from "../src/server/seed/buildSeed";

async function main(): Promise<void> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local");

  const db = createClient<Database>(url, key, { auth: { persistSession: false } });
  const payload = buildSeed();
  const { error } = await db.rpc("reset_demo_data", { payload });
  if (error) throw new Error(`Seeding failed: ${error.message}`);

  const counts = Object.entries(payload)
    .map(([table, rows]) => `${table}: ${rows.length}`)
    .join(", ");
  console.log(`Demo data loaded into ${new URL(url).host}\n${counts}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
