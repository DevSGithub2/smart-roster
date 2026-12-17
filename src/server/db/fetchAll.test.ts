// [TEST · unit (Vitest)]
// What: Tests paging through Supabase's 1,000-row limit with a fake table.
// Why:  A month's roster is about 1,000 rows; it must never be cut off silently.

import { describe, expect, it } from "vitest";
import { fetchAll } from "./fetchAll";

/** A fake table that answers range requests the way Supabase does: at most 1000 rows per page. */
function table(size: number) {
  const requests: [number, number][] = [];
  const page = async (from: number, to: number) => {
    requests.push([from, to]);
    const last = Math.min(to, from + 999, size - 1);
    const data = Array.from({ length: Math.max(0, last - from + 1) }, (_, i) => from + i);
    return { data, error: null };
  };
  return { page, requests };
}

// How to read a test: describe() groups related tests, it() is one test named after the rule it
// proves, and expect(actual).toEqual(expected) fails the test if the two differ. No real database:
// a fake table answers page requests.
describe("fetchAll", () => {
  it("reads every row of a table bigger than one page (a 2x team's month is ~2000 entries)", async () => {
    const { page, requests } = table(2345);
    const rows = await fetchAll("entries", page);
    expect(rows).toHaveLength(2345);
    expect(rows[2344]).toBe(2344);
    expect(requests).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });

  it("asks once more when the last page is exactly full, then stops", async () => {
    const { page, requests } = table(1000);
    expect(await fetchAll("entries", page)).toHaveLength(1000);
    expect(requests).toHaveLength(2);
  });

  it("fails loudly instead of returning a partial month", async () => {
    let calls = 0;
    const page = async () =>
      ++calls === 1
        ? { data: Array.from({ length: 1000 }, (_, i) => i), error: null }
        : { data: null, error: { message: "timeout" } };
    await expect(fetchAll("entries", page)).rejects.toThrow("Could not load entries: timeout");
  });
});
