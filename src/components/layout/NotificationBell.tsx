// [FRONTEND · server component]
// What: Loads the newest notifications from the activity log and hands them to the bell's
//       dropdown (NotificationMenu).
// Why:  Loading on the server keeps the database key off the browser. Every action refreshes the
//       pages afterwards, so the bell updates by itself.

import { Bell } from "lucide-react";
import { connection } from "next/server";
import { getNotifications } from "@/server/services/activityService";
import { NotificationMenu } from "./NotificationMenu";

/** The bell, with its list. Rendered inside Suspense in the Header. */
export async function NotificationBell(): Promise<React.ReactElement> {
  // The log changes all the time, so it must be read when a request arrives, never pre-built at
  // build time. Other header parts get this by reading the URL; the bell reads none, so it says so.
  await connection();
  // If the log can't be read, show the bell without a list rather than breaking the whole header.
  // Only the loading is guarded (.catch); the JSX is built after it, as React requires.
  const data = await getNotifications().catch((error: unknown) => {
    console.error("[activity] could not load notifications:", error);
    return { items: [], unread: 0 };
  });
  return <NotificationMenu items={data.items} unread={data.unread} />;
}

/** Placeholder of the same size while the list loads. */
export function NotificationBellFallback(): React.ReactElement {
  return (
    <span className="text-muted-foreground flex size-8 items-center justify-center" aria-hidden>
      <Bell className="size-4" />
    </span>
  );
}
