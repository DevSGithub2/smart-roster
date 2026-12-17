// [FRONTEND · client component (runs in the browser)]
// What: The bell button with its unread badge, and the dropdown listing recent notifications
//       (what was done, when, and its effect). Unread entries have a dot and a ✓ button to mark
//       that one read; opening an entry also marks it read; "Mark all read" clears them all.
// Why:  The manager sees the history of changes in one place: what was generated, published,
//       edited or added, and whether it left errors. Clicking an entry opens that month. The
//       manager decides when something counts as read (opening the list alone doesn't).

"use client";

import {
  Bell,
  CalendarCog,
  Check,
  CheckCheck,
  CheckCircle2,
  Database,
  PencilLine,
  RotateCcw,
  Send,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { markNotificationsReadAction } from "@/features/activity/actions";
import { markReadLocally, type ActivityKind, type ActivityTone } from "@/lib/activity";
import { APP_TIME_ZONE } from "@/lib/config";
import { cn } from "@/lib/utils";
import type { Notification } from "@/server/services/activityService";

// One icon per kind of action, so the list can be scanned at a glance.
const ICON: Record<ActivityKind, LucideIcon> = {
  generate: CalendarCog,
  validate: CheckCircle2,
  publish: Send,
  edit: PencilLine,
  data: Database,
  reset: RotateCcw,
};

// The icon's colour says how it went: green = fine, orange = errors still open, grey = neutral.
const TONE: Record<ActivityTone, string> = {
  success: "text-green-600 dark:text-green-400",
  warning: "text-orange-600 dark:text-orange-400",
  info: "text-muted-foreground",
};

// "17 Dec, 9:30 pm" in India time. A fixed format (not "2 min ago") so the server's HTML and the
// browser's match exactly.
const when = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: APP_TIME_ZONE,
});

type NotificationMenuProps = { items: Notification[]; unread: number };

export function NotificationMenu({ items, unread }: NotificationMenuProps): React.ReactElement {
  const [, startTransition] = useTransition();
  // What the bell shows. A "mark read" shows at once (useOptimistic); when the server has saved
  // it, the refreshed list from the server takes over. If saving fails, it snaps back.
  const [view, showRead] = useOptimistic({ items, unread }, (state, id: string | null) =>
    markReadLocally(state, id),
  );

  // Mark one notification read (its id), or all of them (null), and save it on the server.
  const markRead = (id: string | null): void => {
    startTransition(async () => {
      showRead(id);
      const result = await markNotificationsReadAction(id);
      if (!result.ok) toast.error(result.error);
    });
  };

  return (
    <DropdownMenu>
      {/* The bell. The badge shows the unread count (9+ when more) in the bell's top-right corner,
          so the bell stays visible, and the label says it for screen readers. It is purple (the
          app's main colour), not red: red only means an error. */}
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={view.unread > 0 ? `Notifications, ${view.unread} unread` : "Notifications"}
        >
          <Bell />
          {view.unread > 0 && (
            <span className="bg-primary text-primary-foreground ring-background absolute top-0.5 right-0.5 flex h-4 min-w-4 translate-x-1/3 -translate-y-1/3 items-center justify-center rounded-full px-1 text-[10px] leading-none font-semibold ring-2">
              {view.unread > 9 ? "9+" : view.unread}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-[min(24rem,calc(100vw-1rem))] p-0">
        {/* Header row: the title; while anything is unread, how many and "Mark all read". It is
            a menu item (like the entries) so the keyboard's arrow keys reach it. preventDefault
            keeps the list open after it is chosen. */}
        <div className="flex min-h-10 items-center justify-between gap-2 py-1 pr-1 pl-3">
          <DropdownMenuLabel className="p-0 text-sm">Notifications</DropdownMenuLabel>
          {view.unread > 0 && (
            <div className="flex items-center gap-1">
              <span className="text-muted-foreground text-xs">{view.unread} new</span>
              <DropdownMenuItem
                className="text-primary px-2 py-1 text-xs font-medium"
                onSelect={(event) => {
                  event.preventDefault();
                  markRead(null);
                }}
              >
                <CheckCheck />
                Mark all read
              </DropdownMenuItem>
            </div>
          )}
        </div>
        <DropdownMenuSeparator className="m-0" />

        {/* The list, newest first, scrolling inside the dropdown. */}
        {view.items.length === 0 ? (
          <p className="text-muted-foreground px-3 py-6 text-center text-sm">
            No activity yet. Generate, publish or change something and it shows here.
          </p>
        ) : (
          <div className="max-h-96 overflow-y-auto p-1">
            {view.items.map((item) => (
              <NotificationItem key={item.id} item={item} onRead={markRead} />
            ))}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// One entry: a dot when unread, the icon, title, detail and time, and (when unread) a ✓ button.
// With a month, the entry links to that month's Overview; opening it marks it read.
function NotificationItem({
  item,
  onRead,
}: {
  item: Notification;
  onRead: (id: string) => void;
}): React.ReactElement {
  const Icon = ICON[item.kind];
  const isNew = !item.read;
  const body = (
    <div className="flex w-full items-start gap-2.5">
      {/* The unread dot, in a fixed-width column so read and unread entries line up. */}
      <span
        aria-hidden
        className={cn("mt-1.5 size-2 shrink-0 rounded-full", isNew && "bg-primary")}
      />
      <Icon className={cn("mt-0.5 size-4 shrink-0", TONE[item.tone])} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className={cn("text-sm leading-snug", isNew && "font-medium")}>
          {isNew && <span className="sr-only">New: </span>}
          {item.title}
        </p>
        {item.detail && <p className="text-muted-foreground mt-0.5 text-xs">{item.detail}</p>}
        <p className="text-muted-foreground mt-0.5 text-xs">
          {when.format(new Date(item.createdAt))}
        </p>
      </div>
    </div>
  );
  // Opening an entry counts as reading it.
  const open = (): void => {
    if (isNew) onRead(item.id);
  };

  return (
    <div className="flex items-start gap-1">
      {item.month ? (
        <DropdownMenuItem asChild className="min-w-0 flex-1 items-start" onSelect={open}>
          <Link href={`/?month=${item.month}`}>{body}</Link>
        </DropdownMenuItem>
      ) : (
        // No month to open: choosing it only marks it read, and the list stays open.
        <DropdownMenuItem
          className="min-w-0 flex-1 items-start"
          onSelect={(event) => {
            event.preventDefault();
            open();
          }}
        >
          {body}
        </DropdownMenuItem>
      )}
      {/* The ✓ button: marks just this entry read, and the list stays open. */}
      {isNew && (
        <DropdownMenuItem
          aria-label={`Mark as read: ${item.title}`}
          title="Mark as read"
          className="text-muted-foreground hover:text-primary size-8 shrink-0 justify-center p-0"
          onSelect={(event) => {
            event.preventDefault();
            onRead(item.id);
          }}
        >
          <Check />
        </DropdownMenuItem>
      )}
    </div>
  );
}
