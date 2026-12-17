// [TEST · unit (Vitest)]
// What: Checks the wording, tone and month of every kind of notification, and the badge count
//       after marking one or all read.
// Why:  The bell is how the manager learns what changed; its text must be right and consistent.

import { describe, expect, it } from "vitest";
import { describeActivity, markReadLocally } from "./activity";

// A run summary like the engine's, with the counts each test cares about.
const summary = (errors: number, warnings = 19) => ({
  errors,
  warnings,
  coveredDays: 942,
  requiredDays: 946,
  coveragePct: 99.5,
});

describe("describeActivity", () => {
  it("generate: shows coverage and counts, orange while errors remain", () => {
    const text = describeActivity({
      kind: "generate",
      month: "2027-01",
      summary: { ...summary(5), wasPublished: false },
    });
    expect(text).toEqual({
      kind: "generate",
      tone: "warning",
      title: "Draft roster generated · January 2027",
      detail: "99.5% covered · 5 errors · 19 notes",
      month: "2027-01",
    });
    const clean = describeActivity({
      kind: "generate",
      month: "2027-01",
      summary: { ...summary(0), wasPublished: true },
    });
    expect(clean.tone).toBe("success");
    expect(clean.detail).toContain("back to draft");
  });

  it("validate: says what changed since the last check", () => {
    const text = describeActivity({
      kind: "validate",
      month: "2027-01",
      summary: { ...summary(1), newConflicts: 1, resolvedConflicts: 0 },
    });
    expect(text.title).toBe("Roster re-checked · January 2027");
    expect(text.detail).toBe("1 error open · 1 new, 0 resolved since the last check");
  });

  it("publish: green when clean, orange and explicit when published with errors", () => {
    expect(
      describeActivity({ kind: "publish", month: "2027-01", errors: 0, compOffs: 4 }),
    ).toMatchObject({
      tone: "success",
      title: "Roster published · January 2027",
      detail: "4 holiday comp-offs credited",
    });
    expect(
      describeActivity({ kind: "publish", month: "2027-01", errors: 1, compOffs: 1 }),
    ).toMatchObject({
      tone: "warning",
      title: "Published with 1 open error · January 2027",
      detail: "1 holiday comp-off credited",
    });
  });

  it("edit and cover: name the person, the day and the effect", () => {
    expect(
      describeActivity({
        kind: "edit",
        month: "2027-01",
        employee: "Priya Sharma",
        date: "2027-01-05",
        status: "WEEKLY_OFF",
        impact: { newConflicts: 2, resolvedConflicts: 0 },
      }),
    ).toMatchObject({
      kind: "edit",
      tone: "warning",
      title: "Priya Sharma set to Weekly off on Tue 5 Jan",
      detail: "0 conflicts resolved, 2 new",
    });
    expect(
      describeActivity({
        kind: "cover",
        month: "2027-01",
        employee: "Sameer Desai",
        brandProcess: "Inkwell Books · CS",
        date: "2027-01-10",
        impact: { newConflicts: 0, resolvedConflicts: 1 },
      }),
    ).toMatchObject({
      tone: "success",
      title: "Sameer Desai now covers Inkwell Books · CS on Sun 10 Jan",
      detail: "1 conflict resolved, 0 new",
    });
  });

  it("data and reset: plain sentences, linked to a month when there is one", () => {
    expect(
      describeActivity({
        kind: "data",
        action: "added",
        noun: "leave",
        name: "Priya Sharma · Wed 20 Jan",
        month: "2027-01",
      }),
    ).toMatchObject({ title: "Leave added: Priya Sharma · Wed 20 Jan", month: "2027-01" });
    expect(
      describeActivity({
        kind: "data",
        action: "removed",
        noun: "public holiday",
        name: null,
        month: null,
      }),
    ).toMatchObject({ title: "Public holiday removed", month: null });
    expect(describeActivity({ kind: "reset", month: "2027-01" }).title).toBe("Demo data reset");
  });
});

describe("markReadLocally", () => {
  // 3 shown, 2 of them unread; the badge counts 5 unread (some are older than the list).
  const view = {
    items: [
      { id: "a", read: false },
      { id: "b", read: true },
      { id: "c", read: false },
    ],
    unread: 5,
  };

  it("marks one entry read and lowers the badge by one", () => {
    expect(markReadLocally(view, "a")).toEqual({
      items: [
        { id: "a", read: true },
        { id: "b", read: true },
        { id: "c", read: false },
      ],
      unread: 4,
    });
  });

  it("leaves the badge alone for an entry that was already read, or unknown", () => {
    expect(markReadLocally(view, "b").unread).toBe(5);
    expect(markReadLocally(view, "zzz").unread).toBe(5);
  });

  it("marks everything read with null, and the badge goes to 0", () => {
    const all = markReadLocally(view, null);
    expect(all.unread).toBe(0);
    expect(all.items.every((i) => i.read)).toBe(true);
  });
});
