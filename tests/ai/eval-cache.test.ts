import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { LlmError, type LlmProvider } from "@/core/llm";
import { CachedProvider } from "../../scripts/eval-cache";

const dir = mkdtempSync(join(tmpdir(), "eval-cache-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const usage = { inputTokens: 1, outputTokens: 1 };
const request = (content: string) => ({
  system: "s",
  messages: [{ role: "user" as const, content }],
  maxTokens: 5,
});

function setup(answers: (string | LlmError)[]) {
  const generateText = vi.fn(async () => {
    const next = answers.shift()!;
    if (next instanceof LlmError) throw next;
    return { value: next, usage };
  });
  const sleep = vi.fn(async () => {});
  const inner = { model: "m", generateText } as unknown as LlmProvider;
  return { generateText, sleep, provider: new CachedProvider(inner, dir, sleep) };
}

describe("eval cache", () => {
  it("asks the AI once per question", async () => {
    const first = setup(["hello"]);
    expect((await first.provider.generateText(request("a"))).value).toBe("hello");
    const second = setup([]);
    expect((await second.provider.generateText(request("a"))).value).toBe("hello");
    expect(second.generateText).not.toHaveBeenCalled();
  });

  it("waits out a per-minute limit but stops at the daily one", async () => {
    const short = setup([new LlmError("rate_limit", "limit", 5_000), "ok"]);
    expect((await short.provider.generateText(request("b"))).value).toBe("ok");
    expect(short.sleep).toHaveBeenCalledWith(5_500);
    const daily = setup([new LlmError("rate_limit", "limit", 3_600_000)]);
    await expect(daily.provider.generateText(request("c"))).rejects.toThrow("limit");
    expect(daily.provider.stopped).toBe("limit");
  });

  it("tries again after timeouts, counts them, and gives up after a few", async () => {
    const slow = () => new LlmError("timeout", "slow");
    const once = setup([slow(), "ok"]);
    expect((await once.provider.generateText(request("d"))).value).toBe("ok");
    expect(once.provider).toMatchObject({ outages: 1, stopped: null });
    const down = setup(Array.from({ length: 5 }, slow));
    await expect(down.provider.generateText(request("e"))).rejects.toThrow("slow");
    expect(down.provider.stopped).toBe("slow");
  });
});
