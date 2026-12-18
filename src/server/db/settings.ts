// [BACKEND · Supabase database access]
// What: Reads and saves the company-wide settings (the one row of company_settings): today, the
//       most days in a row anyone may work.
// Why:  The scheduling engine takes the limit as input, so it must be stored somewhere the manager
//       can change it from the app (ASSUMPTIONS E9). Every Supabase query lives in src/server/db.

import "server-only";
import { db } from "./client";

export type CompanySettings = {
  /** The most days in a row anyone may work before a rest day. */
  maxConsecutiveWorkDays: number;
};

/** The settings row. The table is built to hold exactly one, so a missing row is a setup error. */
export async function getCompanySettings(): Promise<CompanySettings> {
  const { data, error } = await db()
    .from("company_settings")
    .select("max_consecutive_work_days")
    .eq("id", true)
    .single();
  if (error) throw new Error(`Could not load the company settings: ${error.message}`);
  return { maxConsecutiveWorkDays: data.max_consecutive_work_days };
}

/** Save the settings. The database rejects a value outside its allowed range. */
export async function saveCompanySettings(settings: CompanySettings): Promise<void> {
  const { error } = await db()
    .from("company_settings")
    .update({ max_consecutive_work_days: settings.maxConsecutiveWorkDays })
    .eq("id", true);
  if (error) throw new Error(`Could not save the company settings: ${error.message}`);
}
