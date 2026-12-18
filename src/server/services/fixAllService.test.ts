// [TEST · service]
// What: "Fix all" on the server with the database replaced by stand-ins: the preview names each
//       change and saves nothing; applying saves the plan's cells as hand edits, in order, each
//       with the next version; and a page older than the roster is refused.
// Why:  The manager must see exactly what will change, and nothing may be saved over someone
//       else's newer edit.

import { beforeEach, describe, expect, it, vi } from "vitest";
import { generateRoster } from "@/lib/scheduler/generate";
import { seedSchedulerInput } from "@/lib/scheduler/__tests__/seedInput";
import type { RosterEntry } from "@/lib/scheduler/types";

const input = seedSchedulerInput();
const roster = generateRoster(input);
const saved: RosterEntry[] = [];
let stale = false;
vi.mock("@/server/db/monthData", () => ({ loadSchedulerInput: async () => input }));
vi.mock("@/server/db/rosters", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/server/db/rosters")>();
  return {
    ...real,
    getRoster: async () => ({
      id: "roster-1",
      version: 3,
      status: "draft",
      generated_at: "2026-12-18T10:00:00Z",
      published_at: null,
      published_with_errors: false,
    }),
    getRosterEntries: async () => roster.entries,
    // Each save returns the next version, like the real save_manual_edit; or refuses a stale page.
    saveManualEdit: async (_id: string, version: number, entry: RosterEntry) => {
      if (stale) throw new real.StaleRosterError("stale");
      saved.push(entry);
      return version + 1;
    },
  };
});

beforeEach(() => {
  saved.length = 0;
  stale = false;
});

describe("Fix all", () => {
  it("previews every change in words and saves nothing", async () => {
    const { previewFixAll } = await import("./fixAllService");
    const plan = await previewFixAll("2027-01");
    expect(plan.rosterVersion).toBe(3);
    expect(plan.errorsBefore).toBe(6);
    expect(plan.steps).toHaveLength(6);
    expect(plan.steps.some((s) => /covers Inkwell Books · CS$/.test(s.change))).toBe(true);
    expect(plan.steps.some((s) => /gets the day off; .+ covers /.test(s.change))).toBe(true);
    expect(plan.remaining).toEqual([]);
    expect(saved).toEqual([]);
  });

  it("saves the plan as hand edits and reports what it fixed", async () => {
    const { fixAllErrors } = await import("./fixAllService");
    const result = await fixAllErrors("2027-01", 3);
    expect(result).toMatchObject({ fixed: 6, left: 0, cells: 7, errors: 0 });
    expect(saved).toHaveLength(7);
    expect(saved.every((e) => e.isManualOverride)).toBe(true);
  });

  it("refuses a page older than the roster, and says what to do", async () => {
    stale = true;
    const { fixAllErrors } = await import("./fixAllService");
    await expect(fixAllErrors("2027-01", 2)).rejects.toThrow(/Reload the page/);
  });
});
