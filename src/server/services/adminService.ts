// [BACKEND · service]
// What: Save and delete records for the management pages, and reset the demo data.
// Why:  After every change the saved roster is re-checked, so changes never need a manual rebuild
//       (R8, F3).

import "server-only";
import { DEFAULT_MONTH } from "@/lib/config";
import type { EntityKey, FormValues } from "@/features/admin/fields";
import { deleteRow, insertRow, updateRow, type AdminTable } from "@/server/db/admin";
import { db } from "@/server/db/client";
import { saveCompanySettings as saveSettingsRow, type CompanySettings } from "@/server/db/settings";
import { buildSeed } from "@/server/seed/buildSeed";
import { generateMonth } from "./rosterService";

// Entity key -> table. They match today; the map keeps URLs/forms independent of table names.
const TABLE: Record<EntityKey, AdminTable> = {
  employees: "employees",
  brands: "brands",
  processes: "processes",
  pods: "pods",
  brand_processes: "brand_processes",
  assignments: "assignments",
  coverage_overrides: "coverage_overrides",
  holidays: "holidays",
  leaves: "leaves",
  comp_offs: "comp_offs",
  availability: "availability",
};

/**
 * Create (id = null) or update a row from already-validated values. Rosters are not touched:
 * every view re-checks the saved roster live, so the change's impact shows at once (R8, F3).
 */
export async function saveEntity(
  entity: EntityKey,
  id: string | null,
  values: FormValues,
): Promise<void> {
  const table = TABLE[entity];
  // No id = a new row (insert); an id = change that row (update).
  const savedId = id
    ? (await updateRow(table, id, values), id)
    : await insertRow(table, values as never);
  // A comp-off also needs its matching leave kept in step.
  if (entity === "comp_offs") await syncCompOffLeave(savedId);
}

/**
 * Save the company-wide settings. Like every change here, no roster is rebuilt: each view re-checks
 * the saved roster against the new limit when it loads, and "Generate" re-plans around it.
 */
export async function saveCompanySettings(settings: CompanySettings): Promise<void> {
  await saveSettingsRow(settings);
}

export async function deleteEntity(entity: EntityKey, id: string): Promise<void> {
  // Remove a comp-off's linked leave first, then the row itself.
  if (entity === "comp_offs") await unlinkCompOffLeave(id);
  await deleteRow(TABLE[entity], id);
}

/**
 * Using a comp-off = an approved comp_off leave on that day (ASSUMPTIONS L5), kept in step with the
 * comp-off's "use on" date: created, moved or removed with it.
 */
async function syncCompOffLeave(compOffId: string): Promise<void> {
  const { data: compOff, error } = await db()
    .from("comp_offs")
    .select("*")
    .eq("id", compOffId)
    .single();
  if (error) throw new Error(`Could not read comp-off: ${error.message}`);

  // Not used (or no longer used): remove any linked leave.
  if (!compOff.used_on) {
    await unlinkCompOffLeave(compOffId);
    return;
  }
  const leave = {
    employee_id: compOff.employee_id,
    start_date: compOff.used_on,
    end_date: compOff.used_on,
    type: "comp_off" as const,
    status: "approved" as const,
    reason: `Comp-off earned on ${compOff.earned_on}`,
  };
  // Already linked: move the leave to the new date. Otherwise create the leave and link it to the
  // comp-off.
  if (compOff.leave_id) {
    await updateRow("leaves", compOff.leave_id, leave);
  } else {
    const leaveId = await insertRow("leaves", leave);
    await updateRow("comp_offs", compOffId, { leave_id: leaveId });
  }
}

async function unlinkCompOffLeave(compOffId: string): Promise<void> {
  const { data } = await db().from("comp_offs").select("leave_id").eq("id", compOffId).single();
  if (data?.leave_id) {
    await updateRow("comp_offs", compOffId, { leave_id: null, used_on: null });
    await deleteRow("leaves", data.leave_id);
  }
}

/** Public demo (ASSUMPTIONS P1): restore the sample data and generate the demo month's draft. */
export async function resetDemoData(): Promise<void> {
  const { error } = await db().rpc("reset_demo_data", { payload: buildSeed() });
  if (error) throw new Error(`Could not reset demo data: ${error.message}`);
  await generateMonth(DEFAULT_MONTH);
}
