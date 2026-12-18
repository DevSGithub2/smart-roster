// [TEST · service]
// What: Tests the roster assistant on the server with the database and Groq replaced by stand-ins:
//       the facts come from the saved roster and the rule book, the question goes last, Groq's
//       failures become friendly messages, a missing key says so, and the per-visitor limit holds.
// Why:  The assistant answers questions typed by anyone on the public demo; it must stay grounded,
//       cheap and polite when something fails.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generateRoster } from "@/lib/scheduler/generate";
import { seedSchedulerInput } from "@/lib/scheduler/__tests__/seedInput";

// The demo month and its generated roster stand in for the database (read only).
const input = seedSchedulerInput();
const roster = generateRoster(input);
vi.mock("@/server/db/monthData", () => ({ loadSchedulerInput: async () => input }));
vi.mock("@/server/db/directory", () => ({ getPods: async () => [], getProcesses: async () => [] }));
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
const env = { GROQ_API_KEY: "test-key" as string | undefined, GROQ_MODEL: undefined };
vi.mock("@/server/env", () => ({ serverEnv: () => env }));

// Fresh module state (rate limits) for every test.
async function service(): Promise<typeof import("./assistantService")> {
  vi.resetModules();
  return import("./assistantService");
}

function groqReplies(status: number, content = "Priya Sharma is on leave that day."): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () => new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status }),
    ),
  );
}
const sent = (): { role: string; content: string }[] =>
  (
    JSON.parse(String((vi.mocked(fetch).mock.calls[0]![1] as RequestInit).body)) as {
      messages: { role: string; content: string }[];
    }
  ).messages;

beforeEach(() => {
  env.GROQ_API_KEY = "test-key";
});
afterEach(() => vi.unstubAllGlobals());

describe("askAssistant", () => {
  it("answers from the saved roster and the rule book, with the question last", async () => {
    groqReplies(200, "**Priya Sharma** is on leave on Mon 18 Jan.");
    const { askAssistant } = await service();
    const answer = await askAssistant("2027-01", [], "Is Priya Sharma working on 18 Jan?", "v1");
    expect(answer).toBe("Priya Sharma is on leave on Mon 18 Jan.");
    const messages = sent();
    expect(messages[0]!.content).toContain("Answer ONLY from the FACTS");
    expect(messages[1]!.content).toContain("Not too many days in a row");
    expect(messages[1]!.content).toContain("ROSTER OF Priya Sharma:");
    expect(messages[1]!.content).toContain("ON Mon 18 Jan:");
    expect(messages.at(-1)).toEqual({
      role: "user",
      content: "Is Priya Sharma working on 18 Jan?",
    });
  });

  it("uses earlier questions to understand a follow-up", async () => {
    groqReplies(200);
    const { askAssistant } = await service();
    await askAssistant(
      "2027-01",
      [
        { role: "user", content: "What does Priya Sharma do?" },
        { role: "assistant", content: "She runs Lumen Skincare." },
      ],
      "And on the 20th?",
      "v1",
    );
    const messages = sent();
    expect(messages[1]!.content).toContain("ROSTER OF Priya Sharma:");
    expect(messages[1]!.content).toContain("ON Wed 20 Jan: NOT WORKING");
    expect(messages.map((m) => m.role)).toEqual(["system", "system", "user", "assistant", "user"]);
  });

  it("says the AI is not set up when there is no key, without calling Groq", async () => {
    env.GROQ_API_KEY = undefined;
    groqReplies(200);
    const { askAssistant } = await service();
    await expect(askAssistant("2027-01", [], "Hi", "v1")).rejects.toThrow(/not set up/);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("turns a used-up Groq quota into a plain message", async () => {
    groqReplies(429);
    const { askAssistant } = await service();
    await expect(askAssistant("2027-01", [], "Hi", "v1")).rejects.toThrow(/quota is used up/);
  });

  it("limits each visitor to 6 questions a minute, without blocking others", async () => {
    groqReplies(200);
    const { askAssistant } = await service();
    for (let i = 0; i < 6; i++) await askAssistant("2027-01", [], `Question ${i}`, "busy");
    await expect(askAssistant("2027-01", [], "One more", "busy")).rejects.toThrow(/6 questions/);
    expect(await askAssistant("2027-01", [], "Hi", "someone-else")).toBeTruthy();
  });
});
