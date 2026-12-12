import { afterEach, describe, expect, it, vi } from "vitest";
import { readAiConfig } from "@/server/assistant/ai-provider";

const groq = {
  AI_PROVIDER: "openai_compatible",
  AI_BASE_URL: "https://api.groq.com/openai/v1",
  AI_MODEL: "openai/gpt-oss-120b",
  AI_API_KEY: "k",
  AI_DAILY_LIMIT: "50",
};

describe("AI config", () => {
  afterEach(() => vi.restoreAllMocks());

  it("switches between AI and rules through env only", () => {
    expect(readAiConfig(groq)).toMatchObject({
      dailyLimit: 50,
      provider: { model: "openai/gpt-oss-120b" },
    });
    expect(readAiConfig({ ...groq, AI_PROVIDER: "none" })).toBeNull();
    expect(readAiConfig({})).toBeNull();
  });

  it("stays rule-based when the key or model is missing, except for a local server", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(readAiConfig({ ...groq, AI_API_KEY: "" })).toBeNull();
    expect(readAiConfig({ ...groq, AI_MODEL: "" })).toBeNull();
    expect(warn).toHaveBeenCalledTimes(2);
    expect(
      readAiConfig({ ...groq, AI_API_KEY: "", AI_BASE_URL: "http://localhost:11434/v1" }),
    ).not.toBeNull();
  });
});
