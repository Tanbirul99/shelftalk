import type { z } from "zod";

/**
 * The only door to an AI model. The app talks to this interface, so switching between
 * Groq, Gemini, OpenRouter, Ollama or "no AI" is configuration, not code.
 */
export type LlmMessage = { role: "user" | "assistant"; content: string };

export type LlmUsage = { inputTokens: number; outputTokens: number };

export type LlmResult<T> = { value: T; usage: LlmUsage };

export type LlmRequest = {
  system: string;
  messages: LlmMessage[];
  /** Upper bound for the answer, including any hidden reasoning. */
  maxTokens: number;
  temperature?: number;
};

export interface LlmProvider {
  readonly model: string;
  /** Returns data that passed `schema`, or throws LlmError. */
  generateJson<T>(
    request: LlmRequest & { schemaName: string; schema: z.ZodType<T> },
  ): Promise<LlmResult<T>>;
  generateText(request: LlmRequest): Promise<LlmResult<string>>;
}

export type LlmErrorKind =
  "timeout" | "rate_limit" | "auth" | "http" | "network" | "invalid_output";

/** Messages never contain the API key or the raw response body. */
export class LlmError extends Error {
  constructor(
    readonly kind: LlmErrorKind,
    message: string,
    readonly retryAfterMs: number | null = null,
  ) {
    super(message);
    this.name = "LlmError";
  }
}
