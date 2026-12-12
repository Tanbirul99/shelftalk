/** Running and scoring eval cases, shared by the rule-based and the AI eval. */
import { buildAssistantIndex, type ConversationState, type EngineResult } from "@/core/engine";
import type { HistoryMessage } from "@/core/ai";
import type { StoreSnapshot } from "@/core/snapshot";
import { toAsciiDigits } from "@/core/text";
import { seedSnapshot } from "../prisma/seed/build";
import { DESHI_PANTRY, GREEN_LEAF } from "../prisma/seed/data";
import type { EvalCase, TurnCheck } from "../tests/eval/cases";

// Fixed clock so the report is reproducible (seed offer dates are relative to it).
export const NOW = new Date("2026-12-12T10:00:00+06:00");

const snapshots: Record<EvalCase["store"], StoreSnapshot> = {
  deshi: seedSnapshot(DESHI_PANTRY, NOW),
  greenleaf: seedSnapshot(GREEN_LEAF, NOW),
};
const stores = {
  deshi: { snapshot: snapshots.deshi, index: buildAssistantIndex(snapshots.deshi) },
  greenleaf: { snapshot: snapshots.greenleaf, index: buildAssistantIndex(snapshots.greenleaf) },
};

export type Failure = { check: string; detail: string; numeric: boolean };
export type Language = "en" | "banglish" | "bn";
export type TurnResult = {
  say: string;
  expected: TurnCheck;
  language: Language;
  result: EngineResult;
  ms: number;
  intentOk: boolean | null;
  failures: Failure[];
  checks: number;
  numericChecks: number;
};
export type CaseResult = { case: EvalCase; turns: TurnResult[]; passed: boolean };

export type Responder = (
  turn: (typeof stores)[EvalCase["store"]] & {
    state: ConversationState | null;
    message: string;
    now: Date;
  },
  history: HistoryMessage[],
) => EngineResult | Promise<EngineResult>;

export async function runCases(
  cases: readonly EvalCase[],
  respond: Responder,
  msOf: (measured: number) => number = (ms) => ms,
): Promise<CaseResult[]> {
  const results: CaseResult[] = [];
  for (const c of cases) {
    let state: ConversationState | null = null;
    const history: HistoryMessage[] = [];
    const turns: TurnResult[] = [];
    for (const expected of c.turns) {
      const started = performance.now();
      const result: EngineResult = await respond(
        { ...stores[c.store], state, message: expected.say, now: NOW },
        [...history],
      );
      const ms = msOf(performance.now() - started);
      state = result.state;
      history.push(
        { role: "customer", text: expected.say },
        { role: "bot", text: result.reply.text },
      );
      const checked = checkTurn(expected, result);
      // Intent is scored separately (accuracy), not as a hard check.
      const intentOk = expected.intent ? [expected.intent].flat().includes(result.intent) : null;
      if (intentOk === false) {
        checked.failures.push({
          check: "intent",
          detail: `expected ${[expected.intent].flat().join(" or ")}, got ${result.intent}`,
          numeric: false,
        });
      }
      const language = c.lang ?? guessLanguage(expected.say);
      turns.push({ say: expected.say, expected, language, result, ms, intentOk, ...checked });
    }
    results.push({ case: c, turns, passed: turns.every((t) => t.failures.length === 0) });
  }
  return results;
}

/** The engine's answer before the AI reworded it: that is where exact wording is checked. */
export const engineText = (r: EngineResult) => r.trace.ai?.writing.facts ?? r.reply.text;

const hasNumber = (s: string) => /\d/.test(s);
const numbersIn = (s: string): string[] =>
  toAsciiDigits(s)
    .replace(/(\d),(?=\d)/g, "$1")
    .match(/\d+(?:\.\d+)?/g) ?? [];

/** Numbers the customer reads that the engine never said. Must always be empty. */
export function ungroundedNumbers(r: EngineResult): string[] {
  const known = new Set(numbersIn(engineText(r)));
  return numbersIn(r.reply.text).filter((n) => !known.has(n));
}

function checkTurn(turn: TurnCheck, r: EngineResult) {
  const failures: Failure[] = [];
  let checks = 0;
  let numericChecks = 0;
  const verify = (ok: boolean, check: string, detail: string, numeric = false) => {
    checks++;
    if (numeric) numericChecks++;
    if (!ok) failures.push({ check, detail, numeric });
  };
  const text = engineText(r);

  const ungrounded = ungroundedNumbers(r);
  if (ungrounded.length) verify(false, "grounding", `invented ${ungrounded.join(", ")}`, true);
  if (turn.outcome)
    verify(r.outcome === turn.outcome, "outcome", `expected ${turn.outcome}, got ${r.outcome}`);
  for (const s of turn.contains ?? [])
    verify(text.includes(s), "contains", `missing “${s}”`, hasNumber(s));
  for (const s of turn.notContains ?? [])
    verify(
      !text.includes(s) && !r.reply.text.includes(s),
      "notContains",
      `should not say “${s}”`,
      hasNumber(s),
    );
  if (turn.totalMinor !== undefined) {
    const price = r.reply.cards.find((c) => c.type === "price");
    const total = price?.type === "price" ? price.quote.totalMinor : null;
    verify(total === turn.totalMinor, "total", `expected ${turn.totalMinor}, got ${total}`, true);
  }
  if (turn.deliveryMinor !== undefined) {
    const card = r.reply.cards.find((c) => c.type === "delivery");
    const charge = card?.type === "delivery" ? card.delivery.chargeMinor : null;
    verify(
      charge === turn.deliveryMinor,
      "delivery",
      `expected ${turn.deliveryMinor}, got ${charge}`,
      true,
    );
  }
  if (turn.card)
    verify(
      r.reply.cards.some((c) => c.type === turn.card),
      "card",
      `no ${turn.card} card`,
    );
  if (turn.source) {
    const card = r.reply.cards.find((c) => c.type === "source");
    const title = card?.type === "source" ? card.title : "none";
    verify(turn.source.test(title), "source", `expected ${turn.source}, got “${title}”`);
  }
  if (turn.picks) verify(...checkPicks(turn.picks, r));
  if (turn.outOfStockMention)
    verify(
      r.mentions.some((m) => m.variantId === turn.outOfStockMention && !m.wasInStock),
      "mention",
      `no out-of-stock mention for ${turn.outOfStockMention}`,
    );
  return { failures, checks, numericChecks };
}

function checkPicks(
  picks: NonNullable<TurnCheck["picks"]>,
  r: EngineResult,
): [boolean, string, string, boolean] {
  const cards = r.reply.cards.find((c) => c.type === "products");
  const items = cards?.type === "products" ? cards.items : [];
  const problems: string[] = [];
  if (items.length === 0 || items.length > picks.max)
    problems.push(`${items.length} picks (max ${picks.max})`);
  for (const item of items) {
    const v = item.variants.find((x) => x.id === item.highlightVariantId);
    if (!v || v.stock === "OUT_OF_STOCK") problems.push(`${item.name} not in stock`);
    else if (picks.maxPriceMinor !== undefined && v.priceMinor > picks.maxPriceMinor)
      problems.push(`${item.name} ${v.name} costs ${v.priceMinor} > ${picks.maxPriceMinor}`);
  }
  return [problems.length === 0, "picks", problems.join(", "), true];
}

const BANGLISH =
  /\b(?:koto|ache|er|e|te|ki|chai|dam|den|jabe|korbo|keno|kivabe|ta|takar|moddhe|modhu|tel|gur|chal|dal|lage|pathaben|salaikum|alaikum)\b/i;

function guessLanguage(text: string): Language {
  if (/[\u0980-\u09FF]/.test(text)) return "bn";
  return BANGLISH.test(text) ? "banglish" : "en";
}

// ─── Metrics ────────────────────────────────────────────────────────────────

export type Metrics = ReturnType<typeof measure>;

export function measure(results: readonly CaseResult[]) {
  const turns = results.flatMap((r) => r.turns);
  const scored = turns.filter((t) => t.intentOk !== null);
  const hits = scored.filter((t) => t.intentOk).length;
  const latencies = turns.map((t) => t.ms).sort((a, b) => a - b);
  const at = (q: number) =>
    latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * q))] ?? 0;
  const sum = (f: (t: TurnResult) => number) => turns.reduce((n, t) => n + f(t), 0);
  return {
    turns,
    cases: results.length,
    casesPassed: results.filter((r) => r.passed).length,
    intentHits: hits,
    intentTotal: scored.length,
    intentAccuracy: scored.length ? hits / scored.length : 1,
    checks: sum((t) => t.checks) + scored.length,
    failed: sum((t) => t.failures.length),
    numeric: sum((t) => t.numericChecks),
    numericFailed: sum((t) => t.failures.filter((f) => f.numeric).length),
    ungrounded: sum((t) => ungroundedNumbers(t.result).length),
    median: at(0.5),
    p95: at(0.95),
    max: latencies[latencies.length - 1] ?? 0,
  };
}

/** The same results, keeping only turns in one language (for accuracy per language). */
export function intentByLanguage(results: readonly CaseResult[], language: Language) {
  const turns = results
    .flatMap((r) => r.turns)
    .filter((t) => t.language === language && t.intentOk !== null);
  const hits = turns.filter((t) => t.intentOk).length;
  return { hits, total: turns.length, accuracy: turns.length ? hits / turns.length : 1 };
}

export const SCENARIOS = ["S1", "S2", "S3", "S4", "S5", "S6", "S7", "S8", "S9"] as const;

export const scenarioPassed = (results: readonly CaseResult[], scenario: string) => {
  const cases = results.filter((r) => r.case.scenario === scenario);
  return cases.length > 0 && cases.every((c) => c.passed);
};

export const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

export function failureLines(results: readonly CaseResult[]): string[] {
  return results
    .filter((r) => !r.passed)
    .flatMap((r) =>
      r.turns
        .filter((t) => t.failures.length)
        .map(
          (t) =>
            `${r.case.id} “${t.say}”: ${t.failures.map((f) => `${f.check} ${f.detail}`).join("; ")}`,
        ),
    );
}
