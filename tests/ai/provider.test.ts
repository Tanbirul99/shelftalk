import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { LlmError, OpenAiCompatibleProvider, type OpenAiCompatibleConfig } from "@/core/llm";

const ok = (content: string) =>
  Response.json({
    choices: [{ message: { content } }],
    usage: { prompt_tokens: 12, completion_tokens: 3 },
  });

function setup(responses: (Response | Error)[], config: Partial<OpenAiCompatibleConfig> = {}) {
  const fetchMock = vi.fn<typeof fetch>(async () => {
    const next = responses.shift()!;
    if (next instanceof Error) throw next;
    return next;
  });
  const sleep = vi.fn(async () => {});
  const provider = new OpenAiCompatibleProvider({
    baseUrl: "https://api.groq.com/openai/v1/",
    model: "openai/gpt-oss-120b",
    apiKey: "test-key",
    fetch: fetchMock,
    sleep,
    ...config,
  });
  const body = (call: number) => JSON.parse(fetchMock.mock.calls[call]![1]!.body as string);
  return { provider, fetchMock, sleep, body };
}

const request = {
  system: "S",
  messages: [{ role: "user" as const, content: "hi" }],
  maxTokens: 50,
};
const json = { ...request, schemaName: "x", schema: z.object({ a: z.number().nullable() }) };
const kindOf = (promise: Promise<unknown>) =>
  promise.then(
    () => "ok",
    (e: unknown) => (e instanceof LlmError ? e.kind : "other"),
  );

describe("OpenAI-compatible provider", () => {
  it("sends the request and reads text and usage", async () => {
    const { provider, fetchMock, body } = setup([ok(" hello ")]);
    expect(await provider.generateText(request)).toEqual({
      value: "hello",
      usage: { inputTokens: 12, outputTokens: 3 },
    });
    expect(fetchMock.mock.calls[0]![0]).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(body(0)).toMatchObject({
      model: "openai/gpt-oss-120b",
      max_completion_tokens: 50,
      reasoning_effort: "low",
      include_reasoning: false,
    });
  });

  it("sends reasoning options only to models and hosts that know them", async () => {
    const { provider, body } = setup([ok("x")], {
      baseUrl: "http://localhost:11434/v1",
      model: "qwen",
      apiKey: "",
    });
    await provider.generateText(request);
    expect(body(0)).not.toHaveProperty("reasoning_effort");
    expect(body(0)).not.toHaveProperty("include_reasoning");
  });

  it("asks for a strict schema and validates the answer", async () => {
    const { provider, body } = setup([ok('{"a":1}')]);
    expect((await provider.generateJson(json)).value).toEqual({ a: 1 });
    expect(body(0).response_format).toMatchObject({
      type: "json_schema",
      json_schema: {
        name: "x",
        strict: true,
        schema: { additionalProperties: false, required: ["a"] },
      },
    });
  });

  it("falls back to plain JSON mode when schemas aren't supported, and remembers it", async () => {
    const refused = () =>
      Response.json({ error: { message: "response_format json_schema" } }, { status: 400 });
    const { provider, body, fetchMock } = setup([
      refused(),
      ok('```json\n{"a":2}\n```'),
      ok('{"a":3}'),
    ]);
    expect((await provider.generateJson(json)).value).toEqual({ a: 2 });
    expect((await provider.generateJson(json)).value).toEqual({ a: 3 });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(body(2).response_format).toEqual({ type: "json_object" });
  });

  it("rejects answers that aren't JSON, don't fit the schema or are empty", async () => {
    expect(await kindOf(setup([ok("not json")]).provider.generateJson(json))).toBe(
      "invalid_output",
    );
    expect(await kindOf(setup([ok('{"a":"x"}')]).provider.generateJson(json))).toBe(
      "invalid_output",
    );
    expect(await kindOf(setup([ok("")]).provider.generateText(request))).toBe("invalid_output");
  });

  it("retries once on network and server errors", async () => {
    const recovered = setup([new TypeError("fetch failed"), ok("fine")]);
    expect((await recovered.provider.generateText(request)).value).toBe("fine");
    const down = setup([new Response("", { status: 503 }), new Response("", { status: 503 })]);
    expect(await kindOf(down.provider.generateText(request))).toBe("http");
    expect(down.fetchMock).toHaveBeenCalledTimes(2);
  });

  it("waits for short rate limits only", async () => {
    const limited = (seconds: string) =>
      new Response("{}", { status: 429, headers: { "retry-after": seconds } });
    const short = setup([limited("1"), ok("fine")]);
    expect((await short.provider.generateText(request)).value).toBe("fine");
    expect(short.sleep).toHaveBeenCalledWith(1000);
    const long = setup([limited("60")]);
    expect(await kindOf(long.provider.generateText(request))).toBe("rate_limit");
    expect(long.fetchMock).toHaveBeenCalledTimes(1);
  });

  it("reports timeouts and bad keys without retrying or leaking the key", async () => {
    const timeout = Object.assign(new Error("t"), { name: "TimeoutError" });
    const slow = setup([timeout]);
    expect(await kindOf(slow.provider.generateText(request))).toBe("timeout");
    expect(slow.fetchMock).toHaveBeenCalledTimes(1);
    const denied = setup([Response.json({ error: { message: "bad test-key" } }, { status: 401 })]);
    const error = await denied.provider.generateText(request).catch((e: LlmError) => e);
    expect(error).toMatchObject({ kind: "auth" });
    expect((error as LlmError).message).not.toContain("test-key");
  });
});
