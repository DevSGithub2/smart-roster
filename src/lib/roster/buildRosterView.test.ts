// [TEST · unit (Vitest)]
// What: Tests the five roster views and the CSV export against the real demo month.
// Why:  The views must show exactly the right people and coverage rows.

import { describe, expect, it } from "vitest";
import { generateRoster } from "@/lib/scheduler/generate";
import { seedSchedulerInput } from "@/lib/scheduler/__tests__/seedInput";
import { buildSeed } from "@/server/seed/buildSeed";
import { buildRosterView } from "./buildRosterView";
import type { RosterMonthData } from "./types";

// Generate the real demo month once, in the same shape the page loads, so every view is tested
// against real data.
// The real demo month: views are checked against the same data the deployed app shows.
function demoMonth(): RosterMonthData {
  const seed = buildSeed();
  const input = seedSchedulerInput();
  const roster = generateRoster(input);
  const leadOf = new Map(seed.pod_leads.map((l) => [l.pod_id, l.employee_id]));
  return {
    month: "2027-01",
    rosterVersion: 1,
    input,
    pods: seed.pods.map((p) => ({
      id: p.id!,
      name: p.name,
      leadEmployeeId: leadOf.get(p.id!) ?? null,
    })),
    processes: seed.processes.map((p) => ({ id: p.id!, code: p.code, name: p.name })),
    entries: roster.entries,
    coverage: roster.coverage,
    conflicts: roster.conflicts,
    today: "2027-01-10",
  };
}

const data = demoMonth();
const brandId = (name: string): string =>
  data.input.brandProcesses.find((bp) => bp.brandName.startsWith(name))!.brandId;

// How to read a test: describe() groups related tests, it() is one test named after the rule it
// proves, and expect(actual).toEqual(expected) fails the test if the two differ.
describe("buildRosterView", () => {
  it("E1: company view shows every employee, grouped by pod, and every brand-process", () => {
    const view = buildRosterView(data, { kind: "company" })!;
    expect(view.days).toHaveLength(31);
    expect(view.groups).toHaveLength(4);
    expect(view.groups.flatMap((g) => g.rows)).toHaveLength(32);
    expect(view.coverage).toHaveLength(36);
    expect(view.days.find((d) => d.isToday)?.date).toBe("2027-01-10");
    expect(view.days.find((d) => d.date === "2027-01-26")?.holiday).toBe("Republic Day");
  });

  it("E2: pod view names the pod lead and lists only that pod's team", () => {
    const pod = data.pods[0];
    const view = buildRosterView(data, { kind: "pod", id: pod.id })!;
    const team = data.input.employees.filter((e) => e.podId === pod.id);
    expect(view.groups[0].rows).toHaveLength(team.length);
    expect(view.description).toContain("Pod lead:");
    expect(
      view.coverage.every(
        (r) => data.input.brandProcesses.find((bp) => bp.id === r.id)!.podId === pod.id,
      ),
    ).toBe(true);
  });

  it("E3: brand view tells single-resource and multi-employee brands apart", () => {
    expect(buildRosterView(data, { kind: "brand", id: brandId("Lumen") })!.description).toMatch(
      /^Single-resource brand/,
    );
    const kora = buildRosterView(data, { kind: "brand", id: brandId("Kora") })!;
    expect(kora.description).toMatch(/^Multi-employee brand \(3\)/);
    expect(kora.groups[0].rows).toHaveLength(3);
  });

  it("C3/E6: coverage rows show the planned Inkwell gap and closed days", () => {
    const view = buildRosterView(data, { kind: "brand", id: brandId("Inkwell") })!;
    const cs = view.coverage.find((r) => r.label.endsWith("· CS"))!;
    // Tanvi, Inkwell's only person, has her weekly off on Wed 6 Jan (the limit on days in a row
    // rules out Sunday the 10th), and with no backup that day is a gap.
    const jan6 = view.days.findIndex((d) => d.date === "2027-01-06");
    expect(cs.cells[jan6].state).toBe("UNCOVERED");
    expect(cs.cells[jan6].title).toContain("needs 1, has 0");
    const orbit = buildRosterView(data, { kind: "brand", id: brandId("Orbit") })!;
    expect(orbit.coverage[0].cells.some((c) => c.state === "CLOSED")).toBe(true);
  });

  it("E4: process view lists the people assigned to that process", () => {
    const view = buildRosterView(data, { kind: "process", id: "NDR" })!;
    expect(view.coverage.every((r) => r.label.endsWith("· NDR"))).toBe(true);
    expect(view.groups.flatMap((g) => g.rows).length).toBeGreaterThan(0);
  });

  it("E5: employee view counts every day of the month exactly once", () => {
    const priya = data.input.employees.find((e) => e.name.startsWith("Priya"))!;
    const view = buildRosterView(data, { kind: "employee", id: priya.id })!;
    const summary = view.employeeSummary!;
    expect(summary.counts.reduce((n, c) => n + c.days, 0)).toBe(31);
    expect(summary.counts.find((c) => c.status === "WEEKLY_OFF")!.days).toBeGreaterThanOrEqual(4);
    expect(summary.assignments.some((a) => a.label.startsWith("Lumen"))).toBe(true);
  });

  it("names pod leads and floaters next to their name, in sentence case", () => {
    const rows = buildRosterView(data, { kind: "company" })!.groups.flatMap((g) => g.rows);
    const detailOf = (name: string): string => rows.find((r) => r.name.startsWith(name))!.detail;
    expect(detailOf("Meera")).toBe("Pod lead");
    expect(detailOf("Arjun")).toBe("Floater");
    expect(detailOf("Priya")).toBe("");
    const meera = data.input.employees.find((e) => e.name.startsWith("Meera"))!;
    expect(buildRosterView(data, { kind: "employee", id: meera.id })!.description).toMatch(
      /^Pod lead · Pod Alpha · up to \d+ brand-processes a day$/,
    );
  });

  it("flags cells of employees involved in a conflict", () => {
    const view = buildRosterView(data, { kind: "company" })!;
    const flagged = view.groups
      .flatMap((g) => g.rows)
      .flatMap((r) => r.cells)
      .filter((c) => c.flag);
    expect(flagged.length).toBeGreaterThan(0);
  });

  it("returns null for an unknown id (the page shows not found)", () => {
    expect(buildRosterView(data, { kind: "brand", id: "nope" })).toBeNull();
    expect(buildRosterView(data, { kind: "process", id: "XYZ" })).toBeNull();
  });
});

describe("rosterToCsv", () => {
  it("exports one row per employee per day with a header", async () => {
    const { rosterToCsv } = await import("./csv");
    const lines = rosterToCsv(data).trimEnd().split("\r\n");
    expect(lines[0]).toBe('"Date","Employee","Pod","Status","Covers","Edited by hand"');
    expect(lines).toHaveLength(1 + 32 * 31);
  });

  it("neutralises spreadsheet formulas typed into names", async () => {
    const { csvField } = await import("./csv");
    expect(csvField("=HYPERLINK(1)")).toBe(`"'=HYPERLINK(1)"`);
    expect(csvField('Say "hi"')).toBe('"Say ""hi"""');
  });
});
