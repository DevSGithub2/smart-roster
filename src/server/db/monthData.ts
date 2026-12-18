// [BACKEND · Supabase database access]
// What: Loads everything the engine needs for one month (employees, rules, assignments, leaves,
//       holidays…) in a few batched queries.
// Why:  Batch reads, never one query per day or cell (CLAUDE.md §11), so it stays fast as the team
//       grows.

import "server-only";
import { shiftMonth, type MonthKey } from "@/lib/month";
import { addDays, monthDays } from "@/lib/scheduler/dates";
import type { SchedulerInput } from "@/lib/scheduler/types";
import { CARRY_WINDOW_DAYS, trailingWorkRuns } from "@/lib/scheduler/workRuns";
import { db } from "./client";
import { fetchAll } from "./fetchAll";
import { getRoster, getRosterEntries } from "./rosters";
import { getCompanySettings } from "./settings";
import { toSchedulerInput } from "./toSchedulerInput";

/**
 * How many days each person has already worked in a row at the end of the PREVIOUS month, from that
 * month's roster (draft or published). With no roster for it, nobody carries any days in: the
 * stretch is counted from the first of the month (ASSUMPTIONS E9).
 */
async function loadWorkRunBefore(month: MonthKey): Promise<Record<string, number>> {
  const previous = await getRoster(shiftMonth(month, -1));
  if (!previous) return {};
  // The day before this month starts is the previous month's last day.
  const lastDay = addDays(`${month}-01`, -1);
  const entries = await getRosterEntries(previous.id, addDays(lastDay, -(CARRY_WINDOW_DAYS - 1)));
  return trailingWorkRuns(entries, lastDay);
}

/**
 * Everything the engine needs for one month, in 11 parallel reads (never one query per day or
 * per employee: CLAUDE.md §11). Date-based tables are limited to the month.
 */
export async function loadSchedulerInput(month: MonthKey): Promise<SchedulerInput> {
  // The first and last date of the month, used to filter the date-based tables.
  const days = monthDays(month);
  const first = days[0];
  const last = days[days.length - 1];
  const client = db();

  // Run all the reads at the same time (Promise.all) and wait for every one. Each table is read
  // through fetchAll and sorted by a unique column, so nothing is cut off at 1,000 rows.
  const [
    employees,
    brands,
    processes,
    brandProcesses,
    assignments,
    holidays,
    coverageOverrides,
    leaves,
    availability,
    settings,
    workRunBeforeMonth,
  ] = await Promise.all([
    fetchAll("employees", (from, to) =>
      client.from("employees").select("*").order("id").range(from, to),
    ),
    fetchAll("brands", (from, to) => client.from("brands").select("*").order("id").range(from, to)),
    fetchAll("processes", (from, to) =>
      client.from("processes").select("*").order("id").range(from, to),
    ),
    fetchAll("brand processes", (from, to) =>
      client.from("brand_processes").select("*").order("id").range(from, to),
    ),
    fetchAll("assignments", (from, to) =>
      client.from("assignments").select("*").order("id").range(from, to),
    ),
    fetchAll("holidays", (from, to) =>
      client
        .from("holidays")
        .select("*")
        .gte("date", first)
        .lte("date", last)
        .order("date")
        .range(from, to),
    ),
    fetchAll("coverage overrides", (from, to) =>
      client
        .from("coverage_overrides")
        .select("*")
        .gte("date", first)
        .lte("date", last)
        .order("id")
        .range(from, to),
    ),
    // Any leave that overlaps the month (it may start before or end after it).
    fetchAll("leaves", (from, to) =>
      client
        .from("leaves")
        .select("*")
        .lte("start_date", last)
        .gte("end_date", first)
        .order("id")
        .range(from, to),
    ),
    fetchAll("availability", (from, to) =>
      client
        .from("availability")
        .select("*")
        .gte("date", first)
        .lte("date", last)
        .order("id")
        .range(from, to),
    ),
    getCompanySettings(),
    loadWorkRunBefore(month),
  ]);

  // Hand the raw rows to the converter, which reshapes them for the engine.
  return toSchedulerInput(month, {
    employees,
    brands,
    processes,
    brandProcesses,
    assignments,
    holidays,
    coverageOverrides,
    leaves,
    availability,
    maxConsecutiveWorkDays: settings.maxConsecutiveWorkDays,
    workRunBeforeMonth,
  });
}
