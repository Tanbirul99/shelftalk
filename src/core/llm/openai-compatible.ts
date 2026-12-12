import { z } from "zod";
import {
  LlmError,
  type LlmProvider,
  type LlmRequest,
  type LlmResult,
  type LlmUsage,
} from "./types";

export type OpenAiCompatibleConfig = {
  /** e.g. https://api.groq.com/openai/v1 */
  baseUrl: string;
  model: string;
  /** Empty for local servers such as Ollama. */
  apiKey: string;
  /** Total time for one call, including the retry. */
  timeoutMs?: number;
  /** A 429 is retried only when the wait is at most this long; otherwise it fails at once. */
  maxRetryAfterMs?: number;
  /** Extra tries after the first. */
  retries?: number;
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
};

const responseSchema = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string().nullish() }) })).min(1),
  usage: z
    .object({ prompt_tokens: z.number().nullish(), completion_tokens: z.number().nullish() })
    .nullish(),
});

type ResponseFormat = "json_schema" | "json_object";

/**
 * Chat Completions client for any OpenAI-compatible API. Groq is the default.
 * Structured output uses a strict JSON schema; servers that reject it get plain JSON mode.
 * Either way the answer is checked with Zod before it is returned.
 */
export class OpenAiCompatibleProvider implements LlmProvider {
  readonly model: string;
  private readonly config: Required<OpenAiCompatibleConfig>;
  private format: ResponseFormat = "json_schema";

  constructor(config: OpenAiCompatibleConfig) {
    this.model = config.model;
    this.config = {
      timeoutMs: 10_000,
      maxRetryAfterMs: 1_500,
      retries: 1,
      fetch: (...args) => fetch(...args),
      sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      ...config,
      baseUrl: config.baseUrl.replace(/\/+$/, ""),
    };
  }

  async generateText(request: LlmRequest): Promise<LlmResult<string>> {
    const { content, usage } = await this.complete(this.body(request));
    return { value: content.trim(), usage };
  }

  async generateJson<T>(
    request: LlmRequest & { schemaName: string; schema: z.ZodType<T> },
  ): Promise<LlmResult<T>> {
    const { $schema: _draft, ...schema } = z.toJSONSchema(request.schema);
    void _draft;
    const body = () => ({
      ...this.body(request),
      response_format:
        this.format === "json_schema"
          ? {
              type: "json_schema",
              json_schema: { name: request.schemaName, strict: true, schema },
            }
          : { type: "json_object" },
    });

    let answer: { content: string; usage: LlmUsage };
    try {
      answer = await this.complete(body());
    } catch (error) {
      if (!(error instanceof UnsupportedSchemaError)) throw error;
      this.format = "json_object"; // remembered for the next calls
      answer = await this.complete(body());
    }

    let data: unknown;
    try {
      data = JSON.parse(answer.content.replace(/^\s*```(?:json)?|```\s*$/g, ""));
    } catch {
      throw new LlmError("invalid_output", "The AI answer was not JSON");
    }
    const parsed = request.schema.safeParse(data);
    if (!parsed.success) {
      throw new LlmError("invalid_output", "The AI answer did not match the schema");
    }
    return { value: parsed.data, usage: answer.usage };
  }

  private body(request: LlmRequest) {
    const reasoning = /gpt-oss/i.test(this.model);
    return {
      model: this.model,
      messages: [{ role: "system", content: request.system }, ...request.messages],
      temperature: request.temperature ?? 0,
      max_completion_tokens: request.maxTokens,
      // Short tasks: little reasoning, and don't send it back.
      ...(reasoning && { reasoning_effort: "low" }),
      ...(reasoning && this.config.baseUrl.includes("groq.com") && { include_reasoning: false }),
    };
  }

  private async complete(body: object): Promise<{ content: string; usage: LlmUsage }> {
    const deadline = Date.now() + this.config.timeoutMs;
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.request(body, deadline - Date.now());
      } catch (error) {
        const wait = error instanceof LlmError ? this.retryDelay(error) : null;
        if (wait === null || attempt >= this.config.retries || Date.now() + wait >= deadline) {
          throw error;
        }
        await this.config.sleep(wait);
      }
    }
  }

  /** How long to wait before trying again, or null when a retry won't help. */
  private retryDelay(error: LlmError): number | null {
    if (error.kind === "network" || error.kind === "http") return 250;
    if (error.kind === "rate_limit") {
      const wait = error.retryAfterMs ?? Number.POSITIVE_INFINITY;
      return wait <= this.config.maxRetryAfterMs ? wait : null;
    }
    return null;
  }

  private async request(body: object, timeLeftMs: number) {
    let response: Response;
    let payload: unknown;
    try {
      response = await this.config.fetch(`${this.config.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(this.config.apiKey && { Authorization: `Bearer ${this.config.apiKey}` }),
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(Math.max(1, timeLeftMs)),
      });
      payload = await response.json().catch(() => null);
    } catch (error) {
      if (error instanceof Error && /^(TimeoutError|AbortError)$/.test(error.name)) {
        throw new LlmError("timeout", "The AI took too long to answer");
      }
      throw new LlmError("network", "Could not reach the AI service");
    }

    if (!response.ok) throw errorFor(response, payload);
    const parsed = responseSchema.safeParse(payload);
    const content = parsed.success ? parsed.data.choices[0]!.message.content : null;
    if (!parsed.success || !content) {
      throw new LlmError("invalid_output", "The AI sent an empty answer");
    }
    return {
      content,
      usage: {
        inputTokens: parsed.data.usage?.prompt_tokens ?? 0,
        outputTokens: parsed.data.usage?.completion_tokens ?? 0,
      },
    };
  }
}

/** The server doesn't know strict JSON schemas (older or local models). */
class UnsupportedSchemaError extends Error {}

function errorFor(response: Response, payload: unknown): Error {
  const { status } = response;
  const detail = (payload as { error?: { code?: unknown; message?: unknown } } | null)?.error;
  if (status === 401 || status === 403) return new LlmError("auth", "The AI key was rejected");
  if (status === 429) {
    const seconds = Number(response.headers.get("retry-after"));
    return new LlmError(
      "rate_limit",
      "The AI rate limit was reached",
      seconds > 0 ? Math.ceil(seconds * 1000) : null,
    );
  }
  if (status === 400) {
    if (detail?.code === "json_validate_failed") {
      return new LlmError("invalid_output", "The AI answer did not match the schema");
    }
    if (/json_schema|response_format|structured output/i.test(String(detail?.message ?? ""))) {
      return new UnsupportedSchemaError();
    }
  }
  // 4xx other than the above is our mistake (e.g. unknown model): a retry won't fix it.
  return status >= 500
    ? new LlmError("http", `The AI service answered ${status}`)
    : new LlmError("invalid_output", `The AI service rejected the request (${status})`);
}
