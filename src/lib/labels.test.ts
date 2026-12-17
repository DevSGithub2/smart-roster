// [TEST · unit (Vitest)]
// What: Tests that stored values like 'pod_lead' display as 'Pod lead'.
// Why:  One consistent label everywhere.

import { describe, expect, it } from "vitest";

import { humanize } from "./labels";

// How to read a test: describe() groups related tests, it() is one test named after the rule it
// proves, and expect(actual).toEqual(expected) fails the test if the two differ.
describe("humanize", () => {
  it("writes enum values in sentence case with spaces", () => {
    expect(humanize("pod_lead")).toBe("Pod lead");
    expect(humanize("floater")).toBe("Floater");
    expect(humanize("ALL_DAYS")).toBe("All days");
  });

  it("keeps the app's spelling of domain terms", () => {
    expect(humanize("comp_off")).toBe("Comp-off");
  });
});
