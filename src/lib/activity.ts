// [SHARED HELPER]
// What: Turns something the manager did (generate, publish, an edit, a leave added…) into the
//       text of a notification: title, detail, tone and month. Also how the bell looks right
//       after a "mark read", before the server confirms it.
// Why:  One place for the wording, as a pure function, so it is easy to test and every
//       notification reads the same way. The server saves the result in activity_log.

import { formatMonth, type MonthKey } from "@/lib/month";
import { humanize } from "@/lib/labels";
import { formatDay } from "@/lib/scheduler/dates";
import type { RunSummary } from "@/lib/scheduler/summary";
import type { EntryStatus, ISODate } from "@/lib/scheduler/types";

/** What happened, with the facts the text needs. Each `kind` is one type of action. */
export type ActivityEvent =
  | { kind: "generate"; month: MonthKey; summary: RunSummary & { wasPublished: boolean } }
  | {
      kind: "validate";
      month: MonthKey;
      summary: RunSummary & { newConflicts: number; resolvedConflicts: number };
    }
  | { kind: "publish"; month: MonthKey; errors: number; compOffs: number }
  | {
      kind: "edit";
      month: MonthKey;
      employee: string;
      date: ISODate;
      status: EntryStatus;
      impact: { newConflicts: number; resolvedConflicts: number };
    }
  | {
      kind: "cover";
      month: MonthKey;
      employee: string;
      brandProcess: string;
      date: ISODate;
      impact: { newConflicts: number; resolvedConflicts: number };
    }
  | {
      kind: "data";
      action: "added" | "updated" | "removed";
      noun: string;
      name: string | null;
      month: MonthKey | null;
    }
  | { kind: "reset"; month: MonthKey }
  | { kind: "fixAll"; month: MonthKey; fixed: number; left: number; cells: number };

export type ActivityKind = "generate" | "validate" | "publish" | "edit" | "data" | "reset";
export type ActivityTone = "info" | "success" | "warning";

/** The text and labels of one notification, ready to save. */
export type ActivityText = {
  kind: ActivityKind;
  tone: ActivityTone;
  title: string;
  detail: string | null;
  month: MonthKey | null;
};

// "1 error", "5 errors"
const count = (n: number, noun: string): string => `${n} ${noun}${n === 1 ? "" : "s"}`;

// "1 conflict resolved, 2 new" (or "No change in conflicts") after an edit.
const impactText = ({
  newConflicts,
  resolvedConflicts,
}: {
  newConflicts: number;
  resolvedConflicts: number;
}): string =>
  newConflicts + resolvedConflicts === 0
    ? "No change in conflicts"
    : `${count(resolvedConflicts, "conflict")} resolved, ${newConflicts} new`;

/** Build the notification text for one event. */
export function describeActivity(event: ActivityEvent): ActivityText {
  switch (event.kind) {
    // Generate: the new draft's coverage and conflicts; orange if errors remain.
    case "generate": {
      const { errors, warnings, coveragePct } = event.summary;
      return {
        kind: "generate",
        tone: errors > 0 ? "warning" : "success",
        title: `Draft roster generated · ${formatMonth(event.month)}`,
        detail: `${coveragePct}% covered · ${count(errors, "error")} · ${count(warnings, "note")}${event.summary.wasPublished ? " · back to draft" : ""}`,
        month: event.month,
      };
    }
    // Validate: what changed since the previous check. Nobody is moved.
    case "validate": {
      const { errors, newConflicts, resolvedConflicts } = event.summary;
      return {
        kind: "validate",
        tone: errors > 0 ? "warning" : "info",
        title: `Roster re-checked · ${formatMonth(event.month)}`,
        detail: `${count(errors, "error")} open · ${newConflicts} new, ${resolvedConflicts} resolved since the last check`,
        month: event.month,
      };
    }
    // Publish: official now; comp-offs credited; orange if published with errors.
    case "publish":
      return {
        kind: "publish",
        tone: event.errors > 0 ? "warning" : "success",
        title:
          event.errors > 0
            ? `Published with ${count(event.errors, "open error")} · ${formatMonth(event.month)}`
            : `Roster published · ${formatMonth(event.month)}`,
        detail: `${count(event.compOffs, "holiday comp-off")} credited`,
        month: event.month,
      };
    // A cell edited on the Roster page: who, which day, the new status, and its effect.
    case "edit":
      return {
        kind: "edit",
        tone: event.impact.newConflicts > 0 ? "warning" : "info",
        title: `${event.employee} set to ${humanize(event.status === "WORK" ? "working" : event.status)} on ${formatDay(event.date)}`,
        detail: impactText(event.impact),
        month: event.month,
      };
    // "Apply suggestion": a person now covers a brand-process on a day.
    case "cover":
      return {
        kind: "edit",
        tone: event.impact.newConflicts > 0 ? "warning" : "success",
        title: `${event.employee} now covers ${event.brandProcess} on ${formatDay(event.date)}`,
        detail: impactText(event.impact),
        month: event.month,
      };
    // "Fix all": several hand edits in one go; orange if some errors are left for the manager.
    case "fixAll":
      return {
        kind: "edit",
        tone: event.left > 0 ? "warning" : "success",
        title: `Fix all: ${count(event.fixed, "error")} fixed · ${formatMonth(event.month)}`,
        detail: `${count(event.cells, "cell")} changed as hand edits${event.left > 0 ? `; ${count(event.left, "error")} left for you` : "; no errors left"}`,
        month: event.month,
      };
    // A management page change. The roster is not rebuilt; it is re-checked live.
    case "data":
      return {
        kind: "data",
        tone: "info",
        title: `${humanize(event.noun)} ${event.action}${event.name ? `: ${event.name}` : ""}`,
        detail: "The roster was re-checked; any new gap shows on the Overview.",
        month: event.month,
      };
    // Reset: the demo data is back and the demo month regenerated.
    case "reset":
      return {
        kind: "reset",
        tone: "info",
        title: "Demo data reset",
        detail: `Sample data restored and ${formatMonth(event.month)} regenerated.`,
        month: event.month,
      };
  }
}

/** What the bell shows: the newest notifications and the total unread count for its badge. */
export type BellView<T extends { id: string; read: boolean }> = { items: T[]; unread: number };

/**
 * The bell right after the manager marks one notification read (its id) or all of them (null),
 * shown at once while the server saves it. The count only drops for an entry that was unread.
 */
export function markReadLocally<T extends { id: string; read: boolean }>(
  view: BellView<T>,
  id: string | null,
): BellView<T> {
  if (id === null) return { items: view.items.map((i) => ({ ...i, read: true })), unread: 0 };
  const wasUnread = view.items.some((i) => i.id === id && !i.read);
  return {
    items: view.items.map((i) => (i.id === id ? { ...i, read: true } : i)),
    unread: wasUnread ? Math.max(0, view.unread - 1) : view.unread,
  };
}
