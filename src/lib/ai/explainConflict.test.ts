// [TEST · unit (Vitest)]
// What: Tests the AI prompt builder and answer cleaner, and the small rate limiter it relies on.
// Why:  These decide exactly what leaves the server for the AI (only this conflict's facts, capped
//       in size) and how the answer is shown (plain text), so they must not drift.

import { describe, expect, it } from "vitest";
import { createKeyedRateLimiter, createRateLimiter } from "../rateLimit";
import { buildExplainPrompt, cleanAnswer, type ConflictFacts } from "./explainConflict";

const gap: ConflictFacts = {
  type: "OFF_OR_LEAVE_ON_REQUIRED_DAY",
  severity: "error",
  dayLabel: "Wed 6 Jan",
  brandProcess: "Inkwell Books · CS",
  employee: "Tanvi Joshi",
  message: "Inkwell Books · CS needs 1 person on Wed 6 Jan, but nobody is covering it.",
  howToFix: "Pick someone below to cover it.",
  candidates: Array.from({ length: 7 }, (_, i) => ({
    name: `Person ${i + 1}`,
    reason: "Floater in the same pod",
    capacityLeft: 2,
  })),
};

describe("buildExplainPrompt", () => {
  it("sends instructions plus this conflict's facts, best five cover options only", () => {
    const [system, user] = buildExplainPrompt(gap);
    expect(system.role).toBe("system");
    expect(system.content).toContain("Never invent");
    expect(user.content).toContain("Inkwell Books · CS");
    expect(user.content).toContain("Wed 6 Jan");
    expect(user.content).toContain("- Person 1: Floater in the same pod; can take 2 more");
    expect(user.content).toContain("Person 5");
    expect(user.content).not.toContain("Person 6");
  });

  it("caps long fields so the prompt stays small", () => {
    const [, user] = buildExplainPrompt({ ...gap, message: "x".repeat(5000), candidates: [] });
    expect(user.content.length).toBeLessThan(1200);
    expect(user.content).toContain("…");
  });

  it("leaves out lines that don't apply (no brand for a person's conflict)", () => {
    const [, user] = buildExplainPrompt({ ...gap, brandProcess: null, candidates: [] });
    expect(user.content).not.toContain("Brand and process");
    expect(user.content).not.toContain("could cover");
  });
});

describe("cleanAnswer", () => {
  it("removes markdown marks and empty lines, keeping the line breaks", () => {
    expect(cleanAnswer("## Fix\n\n**Assign Meera** today.\n\n- Check `capacity`.")).toBe(
      "Fix\nAssign Meera today.\n- Check capacity.",
    );
  });
});

describe("createRateLimiter", () => {
  it("allows the limit per window, then refuses until the window has passed", () => {
    let t = 0;
    const mayCall = createRateLimiter(2, 60_000, () => t);
    expect([mayCall(), mayCall(), mayCall()]).toEqual([true, true, false]);
    t = 60_000;
    expect(mayCall()).toBe(true);
  });
});

describe("createKeyedRateLimiter", () => {
  it("counts each visitor on their own", () => {
    let t = 0;
    const mayCall = createKeyedRateLimiter(1, 60_000, () => t);
    expect([mayCall("a"), mayCall("a"), mayCall("b")]).toEqual([true, false, true]);
    t = 60_000;
    expect(mayCall("a")).toBe(true);
  });
});
