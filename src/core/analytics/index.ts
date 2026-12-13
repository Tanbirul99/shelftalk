/** Pure helpers for the Analytics page: date ranges, labels and small calculations. */
import { startOfDhakaDay, toDhakaDateString } from "@/core/time/dhaka";

const DAY_MS = 86_400_000;

export const RANGES = [7, 30, 90] as const;
export type RangeDays = (typeof RANGES)[number];

export function readRange(value: unknown): RangeDays {
  return RANGES.find((r) => String(r) === value) ?? 30;
}

/** The last `days` calendar days in Dhaka, today included. `until` is exclusive. */
export function dhakaRange(days: number, now: Date): { since: Date; until: Date; days: string[] } {
  const today = startOfDhakaDay(toDhakaDateString(now)).getTime();
  const since = today - (days - 1) * DAY_MS;
  return {
    since: new Date(since),
    until: new Date(today + DAY_MS),
    days: Array.from({ length: days }, (_, i) => toDhakaDateString(new Date(since + i * DAY_MS))),
  };
}

/** Whole percent, or null when there is nothing to divide by (shown as "—", not 0%). */
export function percentOf(part: number, total: number): number | null {
  return total === 0 ? null : Math.round((part / total) * 100);
}

/** Axis maximum on a clean number, always divisible into whole steps. */
export function niceMax(value: number): { max: number; step: number } {
  for (let power = 1; ; power *= 10) {
    for (const base of [1, 2, 5]) {
      const step = base * power;
      if (step * 4 >= value) return { max: step * Math.max(2, Math.ceil(value / step)), step };
    }
  }
}

export type QuestionGroup = { text: string; count: number; lastAt: Date; conversationId: string };

/** Counts the same question once, ignoring case, spacing and end punctuation. Newest first on ties. */
export function groupQuestions(
  rows: { text: string; at: Date; conversationId: string }[],
): QuestionGroup[] {
  const groups = new Map<string, QuestionGroup>();
  for (const row of rows) {
    const key = row.text
      .toLowerCase()
      .replace(/[\s?!.,।]+/g, " ")
      .trim();
    if (!key) continue;
    const group = groups.get(key);
    if (!group) {
      groups.set(key, {
        text: row.text,
        count: 1,
        lastAt: row.at,
        conversationId: row.conversationId,
      });
    } else {
      group.count += 1;
      if (row.at > group.lastAt) {
        Object.assign(group, {
          text: row.text,
          lastAt: row.at,
          conversationId: row.conversationId,
        });
      }
    }
  }
  return [...groups.values()].sort(
    (a, b) => b.count - a.count || b.lastAt.getTime() - a.lastAt.getTime(),
  );
}

const INTENT_LABELS: Record<string, string> = {
  greeting: "Greeting",
  thanks: "Thanks",
  product_search: "Looking for a product",
  availability: "Is it in stock?",
  price: "Price",
  quote: "Price for a quantity",
  product_info: "Product details",
  recommendation: "Recommendation",
  offers: "Offers",
  delivery: "Delivery",
  faq: "FAQ or policy",
  order_help: "Help with an order",
  complaint: "Complaint",
  human: "Talk to a person",
  injection: "Tried to trick the bot",
  out_of_scope: "Off topic",
  choice: "Picked an option",
  unknown: "Not understood",
};

export const intentLabel = (intent: string) => INTENT_LABELS[intent] ?? intent;
