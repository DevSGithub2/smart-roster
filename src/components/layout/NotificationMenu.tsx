// [FRONTEND · client component (runs in the browser)]
// What: The bell button with its unread badge, and the dropdown listing recent notifications
//       (what was done, when, and its effect). Opening the list marks them read, like most apps;
//       the new ones keep their dot until the list is closed.
// Why:  The manager sees the history of changes in one place: what was generated, published,
//       edited or added, and whether it left errors. Clicking an entry opens that month.

"use client";

import {
  Bell,
  CalendarCog,
  CheckCircle2,
  Database,
  PencilLine,
  RotateCcw,
  Send,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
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
import type { ActivityKind, ActivityTone } from "@/lib/activity";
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
  // The ids that were unread when the list was opened. They keep their dot while it stays open,
  // even though the server has already marked them read; null while the list is closed.
  const [newIds, setNewIds] = useState<Set<string> | null>(null);

  // Opening the list = the manager has seen it: remember which entries were new, then mark them
  // all read on the server. The pages refresh, which clears the badge. Closing forgets the dots.
  const onOpenChange = (open: boolean): void => {
    if (!open) {
      setNewIds(null);
      return;
    }
    setNewIds(new Set(items.filter((item) => !item.read).map((item) => item.id)));
    if (unread === 0) return;
    startTransition(async () => {
      const result = await markNotificationsReadAction();
      if (!result.ok) toast.error(result.error);
    });
  };

  return (
    <DropdownMenu onOpenChange={onOpenChange}>
      {/* The bell. The badge shows the unread count (9+ when more) in the bell's top-right corner,
          so the bell stays visible, and the label says it for screen readers. It is purple (the
          app's main colour), not red: red only means an error. */}
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        >
          <Bell />
          {unread > 0 && (
            <span className="bg-primary text-primary-foreground ring-background absolute top-0.5 right-0.5 flex h-4 min-w-4 translate-x-1/3 -translate-y-1/3 items-center justify-center rounded-full px-1 text-[10px] leading-none font-semibold ring-2">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-[min(24rem,calc(100vw-1rem))] p-0">
        {/* Header row: the title, and how many were new when the list was opened. */}
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <DropdownMenuLabel className="p-0 text-sm">Notifications</DropdownMenuLabel>
          {newIds && newIds.size > 0 && (
            <span className="text-muted-foreground text-xs">{newIds.size} new</span>
          )}
        </div>
        <DropdownMenuSeparator className="m-0" />

        {/* The list, newest first, scrolling inside the dropdown. */}
        {items.length === 0 ? (
          <p className="text-muted-foreground px-3 py-6 text-center text-sm">
            No activity yet. Generate, publish or change something and it shows here.
          </p>
        ) : (
          <div className="max-h-96 overflow-y-auto p-1">
            {items.map((item) => (
              <NotificationItem
                key={item.id}
                item={item}
                isNew={newIds ? newIds.has(item.id) : !item.read}
              />
            ))}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// One entry: icon, title, detail and time; a dot marks it new. With a month, it links to that
// month's Overview.
function NotificationItem({
  item,
  isNew,
}: {
  item: Notification;
  isNew: boolean;
}): React.ReactElement {
  const Icon = ICON[item.kind];
  const body = (
    <div className="flex w-full items-start gap-3">
      <Icon className={cn("mt-0.5 size-4 shrink-0", TONE[item.tone])} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className={cn("text-sm leading-snug", isNew && "font-medium")}>{item.title}</p>
        {item.detail && <p className="text-muted-foreground mt-0.5 text-xs">{item.detail}</p>}
        <p className="text-muted-foreground mt-0.5 text-xs">
          {when.format(new Date(item.createdAt))}
        </p>
      </div>
      {isNew && (
        <span className="bg-primary mt-1.5 size-2 shrink-0 rounded-full" aria-label="New" />
      )}
    </div>
  );
  return item.month ? (
    <DropdownMenuItem asChild className="items-start">
      <Link href={`/?month=${item.month}`}>{body}</Link>
    </DropdownMenuItem>
  ) : (
    <DropdownMenuItem className="items-start">{body}</DropdownMenuItem>
  );
}
