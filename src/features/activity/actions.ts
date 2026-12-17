// [BRIDGE · server actions (browser -> server)]
// What: Marks every notification read; the bell calls it when its list is opened.
// Why:  The only way the browser changes the activity log. It takes no input, so there is nothing
//       for Zod to check; failures become a friendly message.

"use server";

import { revalidatePath } from "next/cache";
import { markAllNotificationsRead } from "@/server/services/activityService";

/** Mark every notification read, then refresh the pages so the bell's badge clears. */
export async function markNotificationsReadAction(): Promise<{ ok: boolean; error?: string }> {
  try {
    await markAllNotificationsRead();
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (error) {
    console.error("[activity] mark read failed:", error);
    return { ok: false, error: "Could not mark notifications read. Please try again." };
  }
}
