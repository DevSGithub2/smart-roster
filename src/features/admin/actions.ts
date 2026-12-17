// [BRIDGE · server actions (browser -> server)]
// What: The functions the management forms call: save (add/edit), delete, reset demo data.
// Why:  One set of actions for every entity, so adding an entity needs no new action code (S4).

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { FriendlyDbError } from "@/server/db/admin";
import * as admin from "@/server/services/adminService";
import { ENTITY_FIELDS, readForm, type EntityKey, type FormState } from "./fields";
import { ENTITY_SCHEMAS } from "./schemas";

// One set of actions for every management page. The page binds the entity (and row id), e.g.
// saveEntityAction.bind(null, "holidays", null). Both are re-checked here: actions are public.

const entitySchema = z.enum(Object.keys(ENTITY_FIELDS) as [EntityKey, ...EntityKey[]]);
const idSchema = z.uuid().nullable();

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

  const parsed = ENTITY_SCHEMAS[key.data].safeParse(readForm(ENTITY_FIELDS[key.data], form));
  if (!parsed.success)
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };

  return attempt(
    () => admin.saveEntity(key.data, rowId.data, parsed.data),
    rowId.data
      ? "Saved. The roster has been re-checked."
      : "Added. The roster has been re-checked.",
  );
}

export async function deleteEntityAction(entity: EntityKey, id: string): Promise<FormState> {
  const key = entitySchema.safeParse(entity);
  const rowId = z.uuid().safeParse(id);
  if (!key.success || !rowId.success) return { ok: false, message: "That request is not valid." };
  return attempt(
    () => admin.deleteEntity(key.data, rowId.data),
    "Removed. The roster has been re-checked.",
  );
}

export async function resetDemoAction(): Promise<FormState> {
  return attempt(() => admin.resetDemoData(), "Demo data restored and January 2027 regenerated.");
}
