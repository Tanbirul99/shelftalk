import "server-only";
import { z } from "zod";
import { OpenAiCompatibleProvider, type LlmProvider } from "@/core/llm";

/** Switching AI on, off or to another service happens here, through .env only. */
const envSchema = z.object({
  AI_PROVIDER: z.enum(["none", "openai_compatible"]).catch("none"),
  AI_BASE_URL: z.url().catch("https://api.groq.com/openai/v1"),
  AI_MODEL: z.string().trim().catch(""),
  AI_API_KEY: z.string().trim().catch(""),
  AI_DAILY_LIMIT: z.coerce.number().int().min(0).catch(500),
});

export type AiConfig = { provider: LlmProvider; dailyLimit: number };

let cached: AiConfig | null | undefined;

/** The configured AI, or null for rule-based mode. */
export function getAi(): AiConfig | null {
  if (cached === undefined) cached = readAiConfig(process.env);
  return cached;
}

export function readAiConfig(source: Record<string, string | undefined>): AiConfig | null {
  const env = envSchema.parse(source);
  if (env.AI_PROVIDER === "none") return null;
  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)/.test(env.AI_BASE_URL);
  if (!env.AI_MODEL || (!env.AI_API_KEY && !isLocal)) {
    console.warn("[ai] AI_MODEL or AI_API_KEY is empty: using rule-based answers.");
    return null;
  }
  return {
    provider: new OpenAiCompatibleProvider({
      baseUrl: env.AI_BASE_URL,
      model: env.AI_MODEL,
      apiKey: env.AI_API_KEY,
      // The customer is waiting: after this, a template answer now beats an AI answer later.
      timeoutMs: 4_000,
    }),
    dailyLimit: env.AI_DAILY_LIMIT,
  };
}
