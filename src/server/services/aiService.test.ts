// [TEST · service]
// What: Tests "AI suggestion" end to end on the server with the database and Groq replaced by
//       stand-ins: the right conflict's facts are sent, answers are cached, Groq's failures become
//       friendly messages, and a missing key says how to set it up.
// Why:  The AI call costs quota and can fail; the manager must always get a clear answer, and the
//       AI must only ever see the facts of the conflict the manager asked about.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generateRoster } from "@/lib/scheduler/generate";
import { seedSchedulerInput } from "@/lib/scheduler/__tests__/seedInput";
import { getMonthOverview } from "./overviewService";

// The demo month and its generated roster stand in for the database (read only).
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
// The key is read from the environment; tests set it per case.
const env = { GROQ_API_KEY: "test-key" as string | undefined, GROQ_MODEL: undefined };
vi.mock("@/server/env", () => ({ serverEnv: () => env }));

// Fresh module state (cache, rate limit) for every test.
async function service(): Promise<typeof import("./aiService")> {
  vi.resetModules();
  return import("./aiService");
}

/** Groq's reply: a status and, if OK, one answer. */
function groqReplies(status: number, content = "Assign Meera Nair: she is free that day."): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () => new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status }),
    ),
  );
}

let firstGapKey = "";
beforeEach(async () => {
  env.GROQ_API_KEY = "test-key";
  const overview = await getMonthOverview("2027-01");
  firstGapKey = overview.conflicts.find((c) => c.candidates.length > 0)!.key;
});
afterEach(() => vi.unstubAllGlobals());

describe("suggestWithAi", () => {
  it("sends only that conflict's facts and returns the answer as plain text", async () => {
    groqReplies(200, "**Assign Meera Nair**: she is free that day.");
    const { suggestWithAi } = await service();
    expect(await suggestWithAi("2027-01", firstGapKey)).toBe(
      "Assign Meera Nair: she is free that day.",
    );
    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    const body = JSON.parse(String((init as RequestInit).body)) as {
      model: string;
      messages: { content: string }[];
    };
    expect(body.model).toBe("llama-3.3-70b-versatile");
    expect(body.messages[1].content).toContain("People the engine says could cover it");
    expect((init as RequestInit).headers).toMatchObject({ Authorization: "Bearer test-key" });
  });

  it("answers a second click from the cache, without calling Groq again", async () => {
    groqReplies(200);
    const { suggestWithAi } = await service();
    await suggestWithAi("2027-01", firstGapKey);
    await suggestWithAi("2027-01", firstGapKey);
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(1);
  });

  it("says how to set it up when there is no key, without calling Groq", async () => {
    env.GROQ_API_KEY = undefined;
    groqReplies(200);
    const { suggestWithAi } = await service();
    await expect(suggestWithAi("2027-01", firstGapKey)).rejects.toThrow(/not set up yet/);
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  });

  it("turns Groq's quota error into a friendly message", async () => {
    groqReplies(429);
    const { suggestWithAi } = await service();
    const failure = suggestWithAi("2027-01", firstGapKey);
    await expect(failure).rejects.toThrow(/quota is used up/);
  });

  // What happened on the live site: Groq refused the default model. The app asks Groq which models
  // the key can use, picks a chat model (not speech or a safety filter), and answers with it.
  it("switches to a model the key can use when Groq refuses the model", async () => {
    const answer = { choices: [{ message: { content: "Assign Lakshmi Pillai." } }] };
    const models = {
      data: [{ id: "whisper-large-v3" }, { id: "openai/gpt-oss-20b" }, { id: "llama-guard-x" }],
    };
    const replies = [
      new Response('{"error":{"code":"model_not_found"}}', { status: 404 }),
      new Response(JSON.stringify(models), { status: 200 }),
      new Response(JSON.stringify(answer), { status: 200 }),
    ];
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => replies.shift()!),
    );
    const { suggestWithAi } = await service();
    expect(await suggestWithAi("2027-01", firstGapKey)).toBe("Assign Lakshmi Pillai.");
    const calls = vi.mocked(fetch).mock.calls;
    expect(String(calls[1][0])).toBe("https://api.groq.com/openai/v1/models");
    const retry = JSON.parse(String((calls[2][1] as RequestInit).body)) as Record<string, unknown>;
    expect(retry).toMatchObject({ model: "openai/gpt-oss-20b", reasoning_effort: "low" });
  });

  it("refuses a conflict that no longer exists", async () => {
    groqReplies(200);
    const { suggestWithAi } = await service();
    await expect(suggestWithAi("2027-01", "nope")).rejects.toThrow(/changed or is fixed/);
  });
});
