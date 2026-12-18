// [TEST · service]
// What: Tests the Overview's read model with the database layer replaced by stand-ins, on the real
//       demo roster: every conflict comes with advice and links, and findDaysOff (the "Fix it:
//       choose a day off" list) finds Nikhil Verma's options, one line per cover person.
// Why:  These are what the manager reads to fix an error, so they must be right on the real data.

import { describe, expect, it, vi } from "vitest";
import { generateRoster } from "@/lib/scheduler/generate";
import { seedSchedulerInput } from "@/lib/scheduler/__tests__/seedInput";
import { findDaysOff, getMonthOverview } from "./overviewService";
import { RosterActionError } from "./rosterService";

// Reads return the demo month and its generated roster; nothing is written by these functions.
const input = seedSchedulerInput();
const roster = generateRoster(input);
vi.mock("@/server/db/monthData", () => ({ loadSchedulerInput: async () => input }));
vi.mock("@/server/db/rosters", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/server/db/rosters")>()),
  getRoster: async () => ({
    id: "roster-1",
    version: 3,
    status: "draft",
    generated_at: "2026-12-18T10:00:00Z",
    published_at: null,
    published_with_errors: false,
  }),
  getRosterEntries: async () => roster.entries,
  getStoredConflictKeys: async () => [],
}));

const stretch = roster.conflicts.find((c) => c.type === "TOO_MANY_CONSECUTIVE_DAYS")!;

describe("getMonthOverview", () => {
  it("gives every conflict a sentence on how to fix it and at least one link", async () => {
    const overview = await getMonthOverview("2027-01");
    expect(overview.conflicts.length).toBe(roster.conflicts.length);
    for (const c of overview.conflicts) {
      expect(c.howToFix.length).toBeGreaterThan(20);
      expect(c.links.length).toBeGreaterThan(0);
    }
  });
});

describe("findDaysOff", () => {
  it("lists days in Nikhil Verma's stretch, one line per person who covers", async () => {
    const options = await findDaysOff("2027-01", stretch.employeeId!, stretch.type, stretch.date);
    expect(options.length).toBeGreaterThan(0);
    for (const option of options) {
      expect(option.dayLabel).toMatch(/Jan$/);
      // Each line names one person once, then everything they take over.
      for (const line of option.covers) expect(line).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+ covers /);
      const people = option.covers.map((line) => line.split(" covers ")[0]);
      expect(new Set(people).size).toBe(people.length);
    }
  });

  it("says the problem is already fixed when the error no longer exists", async () => {
    await expect(
      findDaysOff("2027-01", stretch.employeeId!, stretch.type, "2027-01-20"),
    ).rejects.toBeInstanceOf(RosterActionError);
  });
});
