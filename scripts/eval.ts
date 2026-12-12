/**
 * Phase 3 eval: runs the golden conversations through the rule-based engine against
 * in-memory snapshots of the seed stores (no database), then writes a Markdown report.
 *
 *   npm run eval            → prints a summary, writes docs/eval/phase3-rule-based.md
 *   npm run eval -- --check → also exits 1 if a gate fails (used in CI)
 *
 * Gates: intent accuracy ≥ 75%, every number check passes, required scenarios pass.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import {
  buildAssistantIndex,
  respond,
  type ConversationState,
  type EngineResult,
} from "@/core/engine";
import type { StoreSnapshot } from "@/core/snapshot";
import { seedSnapshot } from "../prisma/seed/build";
import { DESHI_PANTRY, GREEN_LEAF } from "../prisma/seed/data";
import { CASES, REQUIRED_SCENARIOS, type TurnCheck } from "../tests/eval/cases";

const REPORT = "docs/eval/phase3-rule-based.md";
const INTENT_GATE = 0.75;
// Fixed clock so the report is reproducible (seed offer dates are relative to it).
const NOW = new Date("2026-12-12T10:00:00+06:00");

type Failure = { check: string; detail: string; numeric: boolean };
type TurnResult = {
  say: string;
  result: EngineResult;
  ms: number;
  failures: Failure[];
  checks: number;
  numericChecks: number;
};

const hasNumber = (s: string) => /\d/.test(s);

function checkTurn(
  turn: TurnCheck,
  r: EngineResult,
): { failures: Failure[]; checks: number; numericChecks: number } {
  const failures: Failure[] = [];
  let checks = 0;
  let numericChecks = 0;
  const text = r.reply.text;
  const fail = (check: string, detail: string, numeric = false) =>
    failures.push({ check, detail, numeric });
  const count = (numeric: boolean) => {
    checks++;
    if (numeric) numericChecks++;
  };

  if (turn.outcome) {
    count(false);
    if (r.outcome !== turn.outcome) fail("outcome", `expected ${turn.outcome}, got ${r.outcome}`);
  }
  for (const s of turn.contains ?? []) {
    count(hasNumber(s));
    if (!text.includes(s)) fail("contains", `missing “${s}”`, hasNumber(s));
  }
  for (const s of turn.notContains ?? []) {
    count(hasNumber(s));
    if (text.includes(s)) fail("notContains", `should not say “${s}”`, hasNumber(s));
  }
  if (turn.totalMinor !== undefined) {
    count(true);
    const price = r.reply.cards.find((c) => c.type === "price");
    const total = price?.type === "price" ? price.quote.totalMinor : null;
    if (total !== turn.totalMinor) fail("total", `expected ${turn.totalMinor}, got ${total}`, true);
  }
  if (turn.card) {
    count(false);
    if (!r.reply.cards.some((c) => c.type === turn.card)) fail("card", `no ${turn.card} card`);
  }
  if (turn.picks) {
    count(true);
    const cards = r.reply.cards.find((c) => c.type === "products");
    const items = cards?.type === "products" ? cards.items : [];
    if (items.length === 0 || items.length > turn.picks.max)
      fail("picks", `${items.length} picks (max ${turn.picks.max})`, true);
    for (const item of items) {
      const v = item.variants.find((x) => x.id === item.highlightVariantId);
      if (!v || v.stock === "OUT_OF_STOCK") fail("picks", `${item.name} not in stock`, true);
      else if (turn.picks.maxPriceMinor !== undefined && v.priceMinor > turn.picks.maxPriceMinor)
        fail(
          "picks",
          `${item.name} ${v.name} costs ${v.priceMinor} > ${turn.picks.maxPriceMinor}`,
          true,
        );
    }
  }
  if (turn.outOfStockMention) {
    count(false);
    if (!r.mentions.some((m) => m.variantId === turn.outOfStockMention && !m.wasInStock))
      fail("mention", `no out-of-stock mention for ${turn.outOfStockMention}`);
  }
  return { failures, checks, numericChecks };
}

function main() {
  const check = process.argv.includes("--check");
  const stores: Record<string, StoreSnapshot> = {
    deshi: seedSnapshot(DESHI_PANTRY, NOW),
    greenleaf: seedSnapshot(GREEN_LEAF, NOW),
  };
  const indexes = Object.fromEntries(
    Object.entries(stores).map(([k, s]) => [k, buildAssistantIndex(s)]),
  );

  const results = CASES.map((c) => {
    let state: ConversationState | null = null;
    const turns: TurnResult[] = c.turns.map((turn) => {
      const started = performance.now();
      const result = respond({
        snapshot: stores[c.store]!,
        index: indexes[c.store]!,
        state,
        message: turn.say,
        now: NOW,
      });
      const ms = performance.now() - started;
      state = result.state;
      const checked = checkTurn(turn, result);
      if (turn.intent) {
        // Intent is scored separately (accuracy), not as a hard check.
        if (result.intent !== turn.intent)
          checked.failures.push({
            check: "intent",
            detail: `expected ${turn.intent}, got ${result.intent}`,
            numeric: false,
          });
      }
      return { say: turn.say, result, ms, ...checked };
    });
    return { case: c, turns, passed: turns.every((t) => t.failures.length === 0) };
  });

  // ─── Metrics ──────────────────────────────────────────────────────────────
  const allTurns = results.flatMap((r) =>
    r.turns.map((t, i) => ({ ...t, expected: r.case.turns[i]! })),
  );
  const intentTurns = allTurns.filter((t) => t.expected.intent);
  const intentHits = intentTurns.filter((t) => t.result.intent === t.expected.intent).length;
  const intentAccuracy = intentHits / intentTurns.length;
  const numericTotal = allTurns.reduce((n, t) => n + t.numericChecks, 0);
  const numericFailed = allTurns.reduce(
    (n, t) => n + t.failures.filter((f) => f.numeric).length,
    0,
  );
  const checksTotal = allTurns.reduce((n, t) => n + t.checks, 0) + intentTurns.length;
  const checksFailed = allTurns.reduce((n, t) => n + t.failures.length, 0);
  const latencies = allTurns.map((t) => t.ms).sort((a, b) => a - b);
  const p95 = latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95))]!;
  const maxMs = latencies[latencies.length - 1]!;

  const scenarioRows = (["S1", "S2", "S3", "S4", "S5", "S6", "S7", "S8", "S9"] as const).map(
    (s) => {
      const cases = results.filter((r) => r.case.scenario === s);
      return {
        s,
        required: (REQUIRED_SCENARIOS as readonly string[]).includes(s),
        passed: cases.length > 0 && cases.every((c) => c.passed),
      };
    },
  );
  const requiredFailed = scenarioRows.filter((r) => r.required && !r.passed).map((r) => r.s);

  const byIntent = new Map<string, { total: number; hits: number }>();
  for (const t of intentTurns) {
    const row = byIntent.get(t.expected.intent!) ?? { total: 0, hits: 0 };
    row.total++;
    if (t.result.intent === t.expected.intent) row.hits++;
    byIntent.set(t.expected.intent!, row);
  }

  const gates = [
    {
      name: `Intent accuracy ≥ ${INTENT_GATE * 100}%`,
      ok: intentAccuracy >= INTENT_GATE,
      value: pct(intentAccuracy),
    },
    {
      name: "Number checks 100% correct",
      ok: numericFailed === 0,
      value: `${numericTotal - numericFailed}/${numericTotal}`,
    },
    {
      name: `Required scenarios pass (${REQUIRED_SCENARIOS.join(", ")})`,
      ok: requiredFailed.length === 0,
      value: requiredFailed.length ? `failed: ${requiredFailed.join(", ")}` : "all pass",
    },
    { name: "Rule-based answer < 300 ms (max)", ok: maxMs < 300, value: `${maxMs.toFixed(1)} ms` },
  ];

  // ─── Report ───────────────────────────────────────────────────────────────
  const lines: string[] = [
    "# Phase 3 eval: rule-based engine",
    "",
    "Generated by `npm run eval` from [`tests/eval/cases.ts`](../../tests/eval/cases.ts).",
    "The engine runs against in-memory snapshots of the seed stores (Deshi Pantry, Green Leaf Organics); no AI, no database.",
    "",
    "> These cases were written alongside the engine, so they guard against regressions rather than",
    "> measure how well it handles phrasing it has never seen. Phase 4 grows the set to 100+ cases",
    "> with new phrasings and compares rule-based and AI answers on it.",
    "",
    "## Summary",
    "",
    "| Gate | Result | |",
    "|---|---|---|",
    ...gates.map((g) => `| ${g.name} | ${g.value} | ${g.ok ? "✅" : "❌"} |`),
    "",
    `- Cases: **${results.filter((r) => r.passed).length}/${results.length}** fully passed (${allTurns.length} turns, ${checksTotal} checks, ${checksFailed} failed).`,
    `- Intent accuracy: **${intentHits}/${intentTurns.length}** turns (${pct(intentAccuracy)}).`,
    `- Latency per turn: median ${latencies[Math.floor(latencies.length / 2)]!.toFixed(2)} ms, p95 ${p95.toFixed(2)} ms, max ${maxMs.toFixed(2)} ms (engine only, warm index).`,
    "",
    "## Acceptance scenarios",
    "",
    "| Scenario | Required in Phase 3 | Result |",
    "|---|---|---|",
    ...scenarioRows.map(
      (r) =>
        `| ${r.s} | ${r.required ? "yes" : "later (AI phases)"} | ${r.passed ? "✅ pass" : "❌ fail"} |`,
    ),
    "",
    "## Intent accuracy by intent",
    "",
    "| Intent | Correct | Accuracy |",
    "|---|---|---|",
    ...[...byIntent.entries()]
      .sort()
      .map(([k, v]) => `| ${k} | ${v.hits}/${v.total} | ${pct(v.hits / v.total)} |`),
    "",
    "## Cases",
    "",
    "| Case | Store | Turns | Result |",
    "|---|---|---|---|",
    ...results.map(
      (r) =>
        `| ${r.case.scenario ? `**${r.case.scenario}** ` : ""}${r.case.title} | ${r.case.store} | ${r.turns.length} | ${r.passed ? "✅" : "❌"} |`,
    ),
    "",
  ];
  const failures = results.filter((r) => !r.passed);
  if (failures.length) {
    lines.push("## Failures", "");
    for (const r of failures) {
      lines.push(`### ${r.case.id}`, "");
      for (const t of r.turns.filter((x) => x.failures.length)) {
        lines.push(`- **“${t.say}”** → ${t.result.intent} / ${t.result.outcome}`);
        for (const f of t.failures) lines.push(`  - ${f.check}: ${f.detail}`);
        lines.push(
          "",
          "  ```text",
          ...t.result.reply.text.split("\n").map((l) => `  ${l}`),
          "  ```",
          "",
        );
      }
    }
  }
  lines.push("## Sample answers", "");
  for (const r of results.filter((x) => x.case.scenario)) {
    for (const t of r.turns) {
      lines.push(
        `**${r.case.scenario}: “${t.say}”** (${t.result.intent} → ${t.result.trace.handler})`,
        "",
        "```text",
        t.result.reply.text,
        "```",
        "",
      );
    }
  }

  mkdirSync(dirname(REPORT), { recursive: true });
  writeFileSync(REPORT, lines.join("\n"));

  console.log(
    `Cases ${results.filter((r) => r.passed).length}/${results.length} · intent ${pct(intentAccuracy)} · numbers ${numericTotal - numericFailed}/${numericTotal} · max ${maxMs.toFixed(1)} ms`,
  );
  for (const r of failures) {
    for (const t of r.turns.filter((x) => x.failures.length)) {
      console.log(
        `✗ ${r.case.id} “${t.say}”: ${t.failures.map((f) => `${f.check} ${f.detail}`).join("; ")}`,
      );
    }
  }
  for (const g of gates) console.log(`${g.ok ? "✔" : "✗"} ${g.name}: ${g.value}`);
  console.log(`Report: ${REPORT}`);
  if (check && gates.some((g) => !g.ok)) process.exitCode = 1;
}

function pct(n: number): string {
  return `${(n * 100).toFixed(1)}%`;
}

main();
