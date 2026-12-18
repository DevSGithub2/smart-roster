// [BACKEND · service]
// What: Records what the manager did in the activity log (with names filled in) and loads it for
//       the notification bell.
// Why:  So the manager can see what changed, when, and its effect. Recording must never break the
//       action itself, so a failure here is only logged.

import "server-only";
import {
  describeActivity,
  type ActivityEvent,
  type ActivityKind,
  type ActivityTone,
} from "@/lib/activity";
import { formatDay } from "@/lib/scheduler/dates";
import { isMonthKey, type MonthKey } from "@/lib/month";
import type { EntryStatus, ISODate } from "@/lib/scheduler/types";
import type { FieldValue } from "@/features/admin/fields";
import {
  brandProcessLabel,
  employeeName,
  insertActivity,
  listActivity,
  markActivityRead,
} from "@/server/db/activity";

type Impact = { newConflicts: number; resolvedConflicts: number };

/**
 * An event as the actions know it: ids instead of names. The service looks the names up, so the
 * actions stay short.
 */
export type ActivityInput =
  | Extract<ActivityEvent, { kind: "generate" | "validate" | "publish" | "reset" | "fixAll" }>
  | {
      kind: "edit";
      month: MonthKey;
      employeeId: string;
      date: ISODate;
      status: EntryStatus;
      impact: Impact;
    }
  | {
      kind: "cover";
      month: MonthKey;
      employeeId: string;
      brandProcessId: string;
      date: ISODate;
      impact: Impact;
    }
  | {
      kind: "data";
      action: "added" | "updated" | "removed";
      noun: string;
      values: Record<string, FieldValue> | null;
    };

/** Save one entry. Never throws: a notification must not undo or fail the manager's action. */
export async function recordActivity(input: ActivityInput): Promise<void> {
  try {
    const text = describeActivity(await withNames(input));
    await insertActivity({
      kind: text.kind,
      tone: text.tone,
      title: text.title,
      detail: text.detail,
      // Stored as the first day of the month (a date column).
      month: text.month ? `${text.month}-01` : null,
    });
  } catch (error) {
    console.error("[activity] could not record:", error);
  }
}

// Replace ids with names for the text ("Priya Sharma", "Inkwell Books · CS").
async function withNames(input: ActivityInput): Promise<ActivityEvent> {
  switch (input.kind) {
    case "edit": {
      const { employeeId, ...rest } = input;
      return { ...rest, employee: (await employeeName(employeeId)) ?? "An employee" };
    }
    case "cover": {
      const { employeeId, brandProcessId, ...rest } = input;
      const [employee, brandProcess] = await Promise.all([
        employeeName(employeeId),
        brandProcessLabel(brandProcessId),
      ]);
      return {
        ...rest,
        employee: employee ?? "An employee",
        brandProcess: brandProcess ?? "a brand-process",
      };
    }
    case "data":
      return {
        kind: "data",
        action: input.action,
        noun: input.noun,
        ...(await describeValues(input.values)),
      };
    default:
      return input;
  }
}

// A short name for a management record, from its saved values: its name, the employee and
// brand-process it refers to, and its date(s). Also the month it concerns, to link to.
async function describeValues(
  values: Record<string, FieldValue> | null,
): Promise<{ name: string | null; month: MonthKey | null }> {
  if (!values) return { name: null, month: null };
  const text = (key: string): string | null =>
    typeof values[key] === "string" && values[key] !== "" ? (values[key] as string) : null;

  const [employee, brandProcess] = await Promise.all([
    text("employee_id") ? employeeName(text("employee_id")!) : null,
    text("brand_process_id") ? brandProcessLabel(text("brand_process_id")!) : null,
  ]);
  // The record's own date(s): a leave's range, or a holiday / override / unavailable day.
  const start = text("start_date") ?? text("date") ?? text("earned_on");
  const end = text("end_date");
  const dates = start
    ? end && end !== start
      ? `${formatDay(start)} – ${formatDay(end)}`
      : formatDay(start)
    : null;
  const parts = [text("name"), employee, brandProcess, dates].filter(Boolean);
  const month = start?.slice(0, 7) ?? null;
  return {
    name: parts.length ? parts.join(" · ") : null,
    month: month && isMonthKey(month) ? month : null,
  };
}

/** One notification as the bell shows it. */
export type Notification = {
  id: string;
  kind: ActivityKind;
  tone: ActivityTone;
  title: string;
  detail: string | null;
  month: MonthKey | null;
  createdAt: string;
  read: boolean;
};

/** The newest notifications for the bell, and the unread count for its badge. */
export async function getNotifications(
  limit = 30,
): Promise<{ items: Notification[]; unread: number }> {
  const { entries, unread } = await listActivity(limit);
  return {
    unread,
    items: entries.map((row) => ({
      id: row.id,
      kind: row.kind as ActivityKind,
      tone: row.tone as ActivityTone,
      title: row.title,
      detail: row.detail,
      month: row.month ? row.month.slice(0, 7) : null,
      createdAt: row.created_at,
      read: row.read_at !== null,
    })),
  };
}

/** Mark one notification read (its ✓, or opening it), or all of them (null: "Mark all read"). */
export async function markNotificationsRead(id: string | null): Promise<void> {
  await markActivityRead(id);
}
