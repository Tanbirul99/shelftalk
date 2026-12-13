import type { Card, EngineResult, Language } from "@/core/engine";

/** One bot reply as the public widget gets it. The trace and internal details stay on the server. */
export type WidgetReply = {
  conversationId: string;
  messageId: string;
  text: string;
  cards: Card[];
  quickReplies: string[];
  language: Language;
};

/** Each of these must be a message the engine understands (covered by a test). */
export const QUICK_REPLIES = {
  en: { delivery: "Delivery charge?", offers: "Any offers?", human: "Talk to a person" },
  bn: {
    delivery: "ডেলিভারি চার্জ কত?",
    offers: "কোনো অফার আছে?",
    human: "মানুষের সাথে কথা বলতে চাই",
  },
} as const satisfies Record<Language, Record<string, string>>;

export function quickReplies(result: EngineResult): string[] {
  const { cards } = result.reply;
  const has = (type: Card["type"]) => cards.some((c) => c.type === type);
  // A question is open, or the contact buttons are already there.
  if (has("choices") || has("contact") || result.outcome === "CLARIFY") return [];
  const t = QUICK_REPLIES[result.state.language];
  if (result.outcome !== "ANSWERED") return [t.human];
  const next: string[] = [];
  if (result.intent !== "delivery" && (has("products") || has("price"))) next.push(t.delivery);
  if (result.intent !== "offers" && !has("price")) next.push(t.offers);
  return [...next, t.human];
}

/** Offer decisions name offers that haven't started yet, so customers never get them. */
export function publicCards(cards: readonly Card[]): Card[] {
  return cards.map((card) =>
    card.type === "price" ? { ...card, quote: { ...card.quote, decisions: [] } } : card,
  );
}
