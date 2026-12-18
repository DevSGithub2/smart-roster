// [BRIDGE · server actions (browser -> server)]
// What: The functions the management forms call: save (add/edit), delete, reset demo data. Each
//       change is recorded in the activity log (notification bell).
// Why:  One set of actions for every entity, so adding an entity needs no new action code (S4).

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { DEFAULT_MONTH } from "@/lib/config";
import { FriendlyDbError } from "@/server/db/admin";
import { recordActivity } from "@/server/services/activityService";
import * as admin from "@/server/services/adminService";
import { ENTITY_FIELDS, readForm, SETTINGS_FIELDS, type EntityKey, type FormState } from "./fields";
import { companySettingsSchema, ENTITY_SCHEMAS } from "./schemas";

// One set of actions for every management page. The page binds the entity (and row id), e.g.
// saveEntityAction.bind(null, "holidays", null). Both are re-checked here: actions are public.

// The entity name and row id come from the page, but a server action can be called by anyone, so
// both are checked: the entity must be one we know, the id a UUID (or null for a new row).
const entitySchema = z.enum(Object.keys(ENTITY_FIELDS) as [EntityKey, ...EntityKey[]]);
const idSchema = z.uuid().nullable();

// How each kind of record is named in a notification ("Leave added: Priya Sharma · 20 Jan").
const NOUN: Record<EntityKey, string> = {
  employees: "employee",
  brands: "brand",
  processes: "process",
  pods: "pod",
  brand_processes: "brand-process rule",
  assignments: "assignment",
  coverage_overrides: "date override",
  holidays: "public holiday",
  leaves: "leave",
  comp_offs: "comp-off",
  availability: "unavailable day",
};

// Shared wrapper: run the change, refresh all pages, and return a message for the form. Known
// database refusals (FriendlyDbError) are shown as they are; anything else is logged.
async function attempt(work: () => Promise<void>, done: string): Promise<FormState> {
  try {
    await work();
    revalidatePath("/", "layout");
    return { ok: true, message: done };
  } catch (error) {
    if (error instanceof FriendlyDbError) return { ok: false, message: error.message };
    console.error("[admin] action failed:", error);
    return { ok: false, message: "Something went wrong while saving. Please try again." };
  }
}

export async function saveEntityAction(
  entity: EntityKey,
  id: string | null,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const key = entitySchema.safeParse(entity);
  const rowId = idSchema.safeParse(id);
  if (!key.success || !rowId.success) return { ok: false, message: "That request is not valid." };

  // Read the submitted form into plain values, then validate them with this entity's Zod schema.
  // The first problem found is shown to the manager.
  const parsed = ENTITY_SCHEMAS[key.data].safeParse(readForm(ENTITY_FIELDS[key.data], form));
  if (!parsed.success)
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };

  // Save, then record it for the notification bell (recordActivity never throws).
  return attempt(
    async () => {
      await admin.saveEntity(key.data, rowId.data, parsed.data);
      await recordActivity({
        kind: "data",
        action: rowId.data ? "updated" : "added",
        noun: NOUN[key.data],
        values: parsed.data,
      });
    },
    rowId.data
      ? "Saved. The roster has been re-checked."
      : "Added. The roster has been re-checked.",
  );
}

// Delete one row of one entity, after the same checks.
export async function deleteEntityAction(entity: EntityKey, id: string): Promise<FormState> {
  const key = entitySchema.safeParse(entity);
  const rowId = z.uuid().safeParse(id);
  if (!key.success || !rowId.success) return { ok: false, message: "That request is not valid." };
  return attempt(async () => {
    await admin.deleteEntity(key.data, rowId.data);
    await recordActivity({ kind: "data", action: "removed", noun: NOUN[key.data], values: null });
  }, "Removed. The roster has been re-checked.");
}

// Save the company-wide settings (the limit on days worked in a row). Same steps as saving any
// record: read the form, validate it with Zod, save, record it for the bell.
export async function saveCompanySettingsAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const parsed = companySettingsSchema.safeParse(readForm(SETTINGS_FIELDS, form));
  if (!parsed.success)
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  return attempt(async () => {
    await admin.saveCompanySettings({
      maxConsecutiveWorkDays: parsed.data.max_consecutive_work_days,
    });
    await recordActivity({
      kind: "data",
      action: "updated",
      noun: "company working-time limit",
      values: null,
    });
  }, "Saved. The roster has been re-checked against the new limit.");
}

// Restore the demo data (see adminService.resetDemoData).
export async function resetDemoAction(): Promise<FormState> {
  return attempt(async () => {
    await admin.resetDemoData();
    await recordActivity({ kind: "reset", month: DEFAULT_MONTH });
  }, "Demo data restored and January 2027 regenerated.");
}
