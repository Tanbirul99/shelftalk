import { describe, expect, it } from "vitest";
import { dhakaRange, groupQuestions, niceMax, percentOf, readRange } from "@/core/analytics";
import { buildSeedConversations, SEED_DAYS } from "../../prisma/seed/conversations";
import { DESHI_PANTRY } from "../../prisma/seed/data";

describe("date ranges", () => {
  it("covers whole Dhaka days, today included", () => {
    // 20:30 UTC on the 12th is already 02:30 on the 13th in Dhaka.
    const range = dhakaRange(7, new Date("2026-12-12T20:30:00Z"));
    expect(range.days).toHaveLength(7);
    expect(range.days[0]).toBe("2026-12-07");
    expect(range.days.at(-1)).toBe("2026-12-13");
    expect(range.since.toISOString()).toBe("2026-12-06T18:00:00.000Z");
    expect(range.until.toISOString()).toBe("2026-12-13T18:00:00.000Z");
  });

  it("only accepts the offered ranges", () => {
    expect(readRange("7")).toBe(7);
    expect(readRange("9999")).toBe(30);
    expect(readRange(undefined)).toBe(30);
    expect(readRange(["7", "30"])).toBe(30);
  });
});

describe("numbers", () => {
  it("shows no percentage when there is nothing to count", () => {
    expect(percentOf(0, 0)).toBeNull();
    expect(percentOf(1, 3)).toBe(33);
  });

  it("puts the axis on clean whole steps above the highest value", () => {
    for (const value of [0, 1, 4, 5, 7, 23, 99, 1234]) {
      const { max, step } = niceMax(value);
      expect(max).toBeGreaterThanOrEqual(value);
      expect(max % step).toBe(0);
      expect(Number.isInteger(step)).toBe(true);
      expect(max / step).toBeLessThanOrEqual(4);
    }
  });
});

describe("groupQuestions", () => {
  const row = (text: string, day: number) => ({
    text,
    at: new Date(Date.UTC(2026, 11, day)),
    conversationId: `c${day}`,
  });

  it("counts the same question once, whatever its case, spacing and punctuation", () => {
    expect(
      groupQuestions([
        row("egg ache?", 1),
        row("  Egg  ache", 3),
        row("ডিম আছে?", 2),
        row("?!", 4),
      ]),
    ).toEqual([
      { text: "  Egg  ache", count: 2, lastAt: new Date("2026-12-03"), conversationId: "c3" },
      { text: "ডিম আছে?", count: 1, lastAt: new Date("2026-12-02"), conversationId: "c2" },
    ]);
  });
});

describe("demo conversations", () => {
  const now = new Date("2026-12-13T06:00:00Z");
  const chats = buildSeedConversations(DESHI_PANTRY, now);

  it("all lie in the last 30 days, before today", () => {
    const { since } = dhakaRange(SEED_DAYS, now);
    const today = dhakaRange(1, now).since;
    for (const { turns } of chats) {
      expect(turns[0]!.at.getTime()).toBeGreaterThanOrEqual(since.getTime());
      expect(turns.at(-1)!.at.getTime()).toBeLessThan(today.getTime());
    }
  });

  it("cover every kind of result the dashboard shows", () => {
    const results = chats.flatMap((c) => c.turns.map((t) => t.result));
    const outcomes = new Set(results.map((r) => r.outcome));
    for (const outcome of ["ANSWERED", "CLARIFY", "NOT_FOUND", "ESCALATION", "REFUSED"] as const) {
      expect(outcomes).toContain(outcome);
    }
    expect(results.some((r) => r.mentions.some((m) => !m.wasInStock))).toBe(true);
  });
});
