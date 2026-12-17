import { describe, expect, it } from "vitest";

import { humanize } from "./labels";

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
