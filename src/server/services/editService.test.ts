// [TEST · service]
// What: Tests of the manual-edit service with the database layer replaced by stand-ins, on the real
//       demo roster: an edit on an approved-leave day is refused, a stale page is refused, a good
//       edit is saved with the version the page was drawn from, and "give a day off" saves the
//       covers first and the day off last, each with the version the save before it returned.
// Why:  The two rules live in the service, not in the SQL or the engine, so they need their own tests.

import { beforeEach, describe, expect, it, vi } from "vitest";
import { generateRoster } from "@/lib/scheduler/generate";
import { suggestDayOff } from "@/lib/scheduler/suggestDayOff";
import type { RosterEntry } from "@/lib/scheduler/types";
import { seedSchedulerInput } from "@/lib/scheduler/__tests__/seedInput";
import { StaleRosterError } from "@/server/db/rosters";
import { editCell, giveDayOff } from "./editService";
import { RosterActionError } from "./rosterService";

// The database layer is replaced: reads return the demo month, and the one write is a stand-in that
// records its calls and either succeeds or fails as the test says.
const input = seedSchedulerInput();
const entries = generateRoster(input).entries;
type SaveCall = [rosterId: string, expectedVersion: number, entry: RosterEntry, conflicts: unknown];
const saves: SaveCall[] = [];
// The stand-in save returns the next version, as the SQL function does.
let saveOutcome: (expectedVersion: number) => Promise<number> = async (v) => v + 1;
vi.mock("@/server/db/monthData", () => ({ loadSchedulerInput: async () => input }));
vi.mock("@/server/db/rosters", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/server/db/rosters")>()),
  getRoster: async () => ({ id: "roster-1", version: 7 }),
  getRosterEntries: async () => entries,
  saveManualEdit: (...call: SaveCall) => {
    saves.push(call);
    return saveOutcome(call[1]);
  },
}));

// One person on approved leave, and a day on which they have it (the demo's F1 leave).
const leave = input.leaves.find((l) => l.status === "approved" && l.type !== "comp_off")!;
const person = input.employees.find((e) => e.id === leave.employeeId)!;
const workDay = "2027-01-12";

beforeEach(() => {
  saves.length = 0;
  saveOutcome = async (v) => v + 1;
});

describe("editCell", () => {
  it("refuses to set someone to WORK on a day of their approved leave, and saves nothing", async () => {
    const attempt = editCell("2027-01", {
      rosterVersion: 7,
      employeeId: leave.employeeId,
      date: leave.startDate,
      status: "WORK",
      brandProcessIds: [],
    });
    await expect(attempt).rejects.toBeInstanceOf(RosterActionError);
    await expect(attempt).rejects.toThrow(`${person.name} has approved leave on`);
    expect(saves).toHaveLength(0);
  });

  it("still lets the manager set a leave day to another status", async () => {
    await editCell("2027-01", {
      rosterVersion: 7,
      employeeId: leave.employeeId,
      date: leave.startDate,
      status: "LEAVE",
      brandProcessIds: [],
    });
    expect(saves).toHaveLength(1);
  });

  it("saves a good edit as a manual override, with the version the page was drawn from", async () => {
    const free = input.employees.find((e) => e.id !== leave.employeeId)!;
    await editCell("2027-01", {
      rosterVersion: 7,
      employeeId: free.id,
      date: workDay,
      status: "WEEKLY_OFF",
      brandProcessIds: [],
    });
    const [rosterId, version, saved] = saves[0];
    expect(rosterId).toBe("roster-1");
    expect(version).toBe(7);
    expect(saved).toMatchObject({
      employeeId: free.id,
      date: workDay,
      status: "WEEKLY_OFF",
      isManualOverride: true,
    });
  });

  it("turns a stale page into a plain message telling the manager to reload", async () => {
    saveOutcome = async () => {
      throw new StaleRosterError("roster changed");
    };
    const free = input.employees.find((e) => e.id !== leave.employeeId)!;
    const attempt = editCell("2027-01", {
      rosterVersion: 6,
      employeeId: free.id,
      date: workDay,
      status: "WEEKLY_OFF",
      brandProcessIds: [],
    });
    await expect(attempt).rejects.toBeInstanceOf(RosterActionError);
    await expect(attempt).rejects.toThrow("changed by someone else");
  });

  it("does not hide other save failures behind the stale-page message", async () => {
    saveOutcome = async () => {
      throw new Error("connection lost");
    };
    const free = input.employees.find((e) => e.id !== leave.employeeId)!;
    await expect(
      editCell("2027-01", {
        rosterVersion: 7,
        employeeId: free.id,
        date: workDay,
        status: "WEEKLY_OFF",
        brandProcessIds: [],
      }),
    ).rejects.toThrow("connection lost");
  });
});

describe("giveDayOff", () => {
  // The demo's days-in-a-row error (Nikhil Verma, Sat 2 – Sat 9 Jan).
  const stretch = generateRoster(input).conflicts.find(
    (c) => c.type === "TOO_MANY_CONSECUTIVE_DAYS",
  )!;
  const nikhil = stretch.employeeId!;
  // The engine's first suggested day off for Nikhil.
  const firstOption = suggestDayOff(input, entries, stretch)[0];

  it("saves the covers first and the day off last, chaining the versions, and clears the error", async () => {
    const impact = await giveDayOff("2027-01", 7, nikhil, firstOption.date);
    const last = saves.at(-1)!;
    expect(last[2]).toMatchObject({
      employeeId: nikhil,
      date: firstOption.date,
      status: "WEEKLY_OFF",
    });
    expect(saves).toHaveLength(firstOption.covers.length + 1);
    expect(saves.slice(0, -1).every(([, , cell]) => cell.status === "WORK")).toBe(true);
    expect(saves.map(([, version]) => version)).toEqual(saves.map((_, i) => 7 + i));
    expect(impact.resolvedConflicts).toBeGreaterThanOrEqual(1);
    expect(impact.newConflicts).toBe(0);
  });

  it("refuses a day that would not fix anything, and saves nothing", async () => {
    // Sun 10 Jan is already Nikhil's weekly off, so it is not an option.
    await expect(giveDayOff("2027-01", 7, nikhil, "2027-01-10")).rejects.toThrow(
      "no longer fixes the problem",
    );
    expect(saves).toHaveLength(0);
  });
});
