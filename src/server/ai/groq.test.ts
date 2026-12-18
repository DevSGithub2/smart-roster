// [TEST · unit (Vitest)]
// What: Tests how a Groq chat model is picked from the models a key can use.
// Why:  Groq retires models; when it refuses one, the app must pick a real chat model (not a speech
//       model or a safety filter) so "AI suggestion" keeps working without a code change.

import { describe, expect, it } from "vitest";
import { pickChatModel } from "./groq";

describe("pickChatModel", () => {
  it("takes the first preferred model the key has", () => {
    expect(pickChatModel(["openai/gpt-oss-20b", "llama-3.1-8b-instant"])).toBe(
      "llama-3.1-8b-instant",
    );
  });

  it("otherwise takes any chat model, skipping speech and safety models", () => {
    expect(pickChatModel(["whisper-large-v3", "meta-llama/llama-guard-4", "qwen/qwen3-32b"])).toBe(
      "qwen/qwen3-32b",
    );
  });

  it("gives up when the key has no chat model", () => {
    expect(pickChatModel(["whisper-large-v3"])).toBeNull();
  });
});
