// [BRIDGE · server actions (browser -> server)]
// What: Marks one notification read (its ✓ button, or opening it), or all of them ("Mark all
//       read").
// Why:  The only way the browser changes the activity log. The id comes from the browser, so Zod
//       checks it first; failures become a friendly message.

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { markNotificationsRead } from "@/server/services/activityService";

// A notification id, or null for "all". Anything else is refused before touching the database.
const targetSchema = z.uuid().nullable();

/** Mark one notification (id) or all (null) read, then refresh the pages so the badge updates. */
export async function markNotificationsReadAction(
  id: string | null,
): Promise<{ ok: boolean; error?: string }> {
  const parsed = targetSchema.safeParse(id);
  if (!parsed.success) return { ok: false, error: "That notification could not be found." };
  try {
    await markNotificationsRead(parsed.data);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (error) {
    console.error("[activity] mark read failed:", error);
    return { ok: false, error: "Could not mark notifications read. Please try again." };
  }
}
