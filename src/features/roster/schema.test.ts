// [TEST · input validation]
// What: The roster actions must carry the roster version the page was drawn from.
// Why:  Without it the server could not tell a stale page from a fresh one (two managers editing).

import { describe, expect, it } from "vitest";
import { assignCoverSchema, cellEditSchema } from "./schema";

const employeeId = "00000000-0000-4000-8002-000000000001";
const brandProcessId = "00000000-0000-4000-8005-000000000001";
const edit = {
  month: "2027-01",
  rosterVersion: 3,
  employeeId,
  date: "2027-01-12",
  status: "WORK",
  brandProcessIds: [brandProcessId],
};
const cover = {
  month: "2027-01",
  rosterVersion: 3,
  employeeId,
  date: "2027-01-12",
  brandProcessId,
};

describe("roster action schemas", () => {
  it("accept a request that carries the roster version", () => {
    expect(cellEditSchema.safeParse(edit).success).toBe(true);
    expect(assignCoverSchema.safeParse(cover).success).toBe(true);
  });

  it.each([undefined, 0, -1, 1.5, "3"])("reject roster version %s", (rosterVersion) => {
    expect(cellEditSchema.safeParse({ ...edit, rosterVersion }).success).toBe(false);
    expect(assignCoverSchema.safeParse({ ...cover, rosterVersion }).success).toBe(false);
  });
});
