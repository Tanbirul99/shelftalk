import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { LlmError, type LlmProvider, type LlmRequest, type LlmResult } from "@/core/llm";

/** Waits longer than this mean the daily quota is used up, not the per-minute one. */
const MAX_WAIT_MS = 90_000;
const MAX_WAITS = 8;
/** Timeouts and outages are tried again this often, and counted in the report. */
const MAX_OUTAGES = 4;

/**
 * Wraps the real provider for evals: saves every answer on disk, so a run that hits the free
 * daily quota continues where it stopped, and waits out per-minute limits.
 * `stopped` is set when the run can't give a fair result any more.
 */
export class CachedProvider implements LlmProvider {
  readonly model: string;
  stopped: string | null = null;
  calls = 0;
  fromCache = 0;
  /** Calls lost to timeouts and outages; live, each one would mean a rule-based answer. */
  outages = 0;
  /** Time the AI took in the current turn (also for cached answers, without the waiting). */
  turnMs = 0;

  constructor(
    private readonly inner: LlmProvider,
    private readonly dir: string,
    private readonly sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)),
  ) {
    this.model = inner.model;
    mkdirSync(dir, { recursive: true });
  }

  generateText(request: LlmRequest) {
    return this.cached({ ...request }, () => this.inner.generateText(request));
  }

  generateJson<T>(request: LlmRequest & { schemaName: string; schema: z.ZodType<T> }) {
    const { schema, ...rest } = request;
    return this.cached({ ...rest, schema: z.toJSONSchema(schema) }, () =>
      this.inner.generateJson(request),
    );
  }

  private async cached<T>(key: object, call: () => Promise<LlmResult<T>>): Promise<LlmResult<T>> {
    const hash = createHash("sha256")
      .update(JSON.stringify([this.model, key]))
      .digest("hex")
      .slice(0, 24);
    const file = join(this.dir, `${hash}.json`);
    this.calls++;
    if (existsSync(file)) {
      this.fromCache++;
      const saved = JSON.parse(readFileSync(file, "utf8")) as LlmResult<T> & { ms: number };
      this.turnMs += saved.ms;
      return { value: saved.value, usage: saved.usage };
    }
    let outages = 0;
    for (let waits = 0; ; waits++) {
      const started = performance.now();
      try {
        const result = await call();
        const ms = Math.round(performance.now() - started);
        this.turnMs += ms;
        writeFileSync(file, JSON.stringify({ ...result, ms }));
        return result;
      } catch (error) {
        if (!(error instanceof LlmError)) throw error;
        const wait = error.retryAfterMs ?? 20_000;
        if (error.kind === "rate_limit" && wait <= MAX_WAIT_MS && waits < MAX_WAITS) {
          await this.sleep(wait + 500);
          continue;
        }
        if (["timeout", "http", "network"].includes(error.kind) && outages < MAX_OUTAGES) {
          outages++;
          this.outages++;
          await this.sleep(5_000 * outages);
          continue;
        }
        // Bad JSON is a fair (bad) result of the model; everything else is not about the model.
        if (error.kind !== "invalid_output") this.stopped = error.message;
        throw error;
      }
    }
  }
}
