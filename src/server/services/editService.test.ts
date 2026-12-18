// [TEST · service]
// What: Tests of the manual-edit service with the database layer replaced by stand-ins, on the real
//       demo roster: an edit on an approved-leave day is refused, a stale page is refused, and a good
//       edit is saved with the version the page was drawn from.
// Why:  The two rules live in the service, not in the SQL or the engine, so they need their own tests.

import { beforeEach, describe, expect, it, vi } from "vitest";
import { generateRoster } from "@/lib/scheduler/generate";
import type { RosterEntry } from "@/lib/scheduler/types";
import { seedSchedulerInput } from "@/lib/scheduler/__tests__/seedInput";
import { StaleRosterError } from "@/server/db/rosters";
import { editCell } from "./editService";
import { RosterActionError } from "./rosterService";

// The database layer is replaced: reads return the demo month, and the one write is a stand-in that
// records its calls and either succeeds or fails as the test says.
const input = seedSchedulerInput();
const entries = generateRoster(input).entries;
type SaveCall = [rosterId: string, expectedVersion: number, entry: RosterEntry, conflicts: unknown];
const saves: SaveCall[] = [];
let saveOutcome: () => Promise<void> = async () => undefined;
vi.mock("@/server/db/monthData", () => ({ loadSchedulerInput: async () => input }));
vi.mock("@/server/db/rosters", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/server/db/rosters")>()),
  getRoster: async () => ({ id: "roster-1", version: 7 }),
  getRosterEntries: async () => entries,
  saveManualEdit: (...call: SaveCall) => {
    saves.push(call);
    return saveOutcome();
  },
}));

// One person on approved leave, and a day on which they have it (the demo's F1 leave).
const leave = input.leaves.find((l) => l.status === "approved" && l.type !== "comp_off")!;
const person = input.employees.find((e) => e.id === leave.employeeId)!;
const workDay = "2027-01-12";

beforeEach(() => {
  saves.length = 0;
  saveOutcome = async () => undefined;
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
