/**
 * The assistant with AI switched on:
 *
 *   rules read the message ─ sure? ──────────────► engine ► FACTS ► AI writes ► validator ► reply
 *                          └ not sure ► AI reads ┘                              └ fail ► template
 *
 * The AI never decides a price, stock, offer or charge. Every AI failure (no quota, timeout,
 * bad JSON, wrong number) ends in the rule-based answer, never in an error for the customer.
 */
import {
  INITIAL_STATE,
  respond,
  type AiStep,
  type AiTrace,
  type AssistantIndex,
  type ConversationState,
  type EngineResult,
} from "@/core/engine";
import { LlmError, type LlmProvider, type LlmUsage } from "@/core/llm";
import { searchFaqs } from "@/core/matching";
import { understand, type Understanding } from "@/core/nlu";
import type { StoreSnapshot } from "@/core/snapshot";
import {
  aiUnderstandingSchema,
  mergeUnderstanding,
  rulesAreSure,
  understandingRequest,
  type HistoryMessage,
} from "./understand";
import { skipWritingReason, tidyReply, writingPlan } from "./write";

export type { HistoryMessage } from "./understand";

export type AiOptions = {
  provider: LlmProvider;
  /** Counts one call against the daily cap; false means the cap is reached. */
  reserveCall?: () => Promise<boolean>;
};

export async function respondWithAi(params: {
  snapshot: StoreSnapshot;
  index: AssistantIndex;
  state?: ConversationState | null;
  message: string;
  history?: readonly HistoryMessage[];
  now: Date;
  ai: AiOptions;
}): Promise<EngineResult> {
  const { snapshot, index, message, now } = params;
  const state = params.state ?? INITIAL_STATE;
  const calls = new AiCalls(params.ai);

  // 1. Understand
  const rules = understand(message, {
    expectDistrict: state.pendingIntent === "delivery",
    expectChoice: state.pendingChoice.length > 0,
  });
  const sure = rulesAreSure(rules, state, index, searchFaqs(index.faqs, message)[0]?.score ?? 0);
  let understanding: Understanding = rules;
  let understandingStep: AiStep;
  if (sure) {
    understandingStep = skipped(sure);
  } else {
    const request = understandingRequest({ snapshot, message, history: params.history ?? [] });
    understandingStep = await calls.run(
      (provider) =>
        provider.generateJson({
          ...request,
          schemaName: "customer_message",
          schema: aiUnderstandingSchema,
        }),
      (value) => {
        understanding = mergeUnderstanding(rules, value, snapshot, index);
        return { status: "used", note: `rules: ${rules.intent}, AI: ${value.intent}` };
      },
    );
  }

  // 2. Decide, with code only
  const result = respond({ snapshot, index, state, message, now, understanding });

  // 3. Write
  let text = result.reply.text;
  const skip = skipWritingReason(result);
  let writingStep: AiStep;
  if (skip) {
    writingStep = skipped(skip);
  } else {
    const plan = writingPlan({ snapshot, result, message });
    writingStep = await calls.run(
      (provider) => provider.generateText(plan.request),
      (value) => {
        const reply = tidyReply(value);
        const problems = plan.check(reply);
        if (problems.length > 0) {
          return { status: "rejected", note: "failed the fact check", problems, draft: reply };
        }
        text = reply;
        return { status: "used", note: "passed the fact check", facts: result.reply.text };
      },
    );
  }

  const ai: AiTrace = {
    model: params.ai.provider.model,
    understanding: understandingStep,
    writing: writingStep,
    ...calls.usage,
  };
  return {
    ...result,
    reply: { ...result.reply, text },
    trace: {
      ...result.trace,
      mode: [understandingStep, writingStep].some((s) => s.status === "used") ? "ai" : "rule-based",
      ai,
    },
  };
}

const skipped = (note: string): AiStep => ({ status: "skipped", note, ms: 0 });

/** Runs the AI calls of one turn: daily cap, timing, usage, and no second try once the AI is down. */
class AiCalls {
  readonly usage: LlmUsage = { inputTokens: 0, outputTokens: 0 };
  private down: string | null = null;

  constructor(private readonly options: AiOptions) {}

  async run<T>(
    call: (provider: LlmProvider) => Promise<{ value: T; usage: LlmUsage }>,
    apply: (value: T) => Omit<AiStep, "ms">,
  ): Promise<AiStep> {
    if (this.down) return { status: "failed", note: this.down, ms: 0 };
    const started = performance.now();
    const elapsed = () => Math.round(performance.now() - started);
    try {
      if (this.options.reserveCall && !(await this.options.reserveCall())) {
        this.down = "daily AI limit reached";
        return { status: "failed", note: this.down, ms: elapsed() };
      }
      const { value, usage } = await call(this.options.provider);
      this.usage.inputTokens += usage.inputTokens;
      this.usage.outputTokens += usage.outputTokens;
      return { ...apply(value), ms: elapsed() };
    } catch (error) {
      const note = error instanceof LlmError ? error.message : "The AI call failed";
      // A bad answer may be a one-off; anything else would only make the customer wait again.
      if (!(error instanceof LlmError && error.kind === "invalid_output")) this.down = note;
      return { status: "failed", note, ms: elapsed() };
    }
  }
}
