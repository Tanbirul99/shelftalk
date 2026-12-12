import type { StockState } from "@/core/catalog/schema";
import type { Intent, Size } from "@/core/nlu";
import type { CartQuote, OfferDecision } from "@/core/pricing";

export type Language = "en" | "bn";

/** Saved as JSON on the conversation between turns. */
export type ConversationState = {
  /** Products the customer is talking about ("the 1kg" applies to these). */
  focusProductIds: string[];
  focusVariantId: string | null;
  lastQuantity: number | null;
  /** District code from the last delivery question. */
  district: string | null;
  language: Language;
  /** Options offered as chips; "2" or "the second one" picks from here. */
  pendingChoice: { id: string; label: string; kind: "product" | "variant" }[];
  /** What we were answering when we asked the clarifying question. */
  pendingIntent: Intent | null;
  pendingQuantity: number | null;
  pendingSize: Size | null;
  lastIntent: Intent | null;
  /** Fallback / not-found answers in a row (2 → offer a human). */
  failedTurns: number;
  escalated: boolean;
};

export const INITIAL_STATE: ConversationState = {
  focusProductIds: [],
  focusVariantId: null,
  lastQuantity: null,
  district: null,
  language: "en",
  pendingChoice: [],
  pendingIntent: null,
  pendingQuantity: null,
  pendingSize: null,
  lastIntent: null,
  failedTurns: 0,
  escalated: false,
};

export type Outcome = "ANSWERED" | "CLARIFY" | "NOT_FOUND" | "FALLBACK" | "ESCALATION" | "REFUSED";

export type ProductCardVariant = {
  id: string;
  name: string;
  priceMinor: number;
  compareAtMinor: number | null;
  stock: StockState;
  /** Shown only when stock is low ("only 3 left"). */
  stockQty: number | null;
};

export type ProductCardData = {
  productId: string;
  name: string;
  categoryName: string | null;
  imageUrl: string | null;
  productUrl: string | null;
  variants: ProductCardVariant[];
  /** The size the customer asked about. */
  highlightVariantId: string | null;
  /** Short labels of active offers, e.g. "Honey bulk saver: 3+ → 10% off". */
  offers: string[];
  /** Set when shown as an alternative to something out of stock. */
  alternativeFor?: string;
};

export type DeliveryCardData = {
  districtEn: string;
  districtBn: string;
  zoneName: string;
  chargeMinor: number;
  baseChargeMinor: number;
  free: boolean;
  freeAboveMinor: number | null;
  freeDeliveryGapMinor: number | null;
  minDays: number;
  maxDays: number;
  cod: boolean;
};

export type Card =
  | { type: "products"; items: ProductCardData[] }
  | { type: "price"; quote: CartQuote; tip: string | null }
  | { type: "delivery"; delivery: DeliveryCardData }
  | { type: "choices"; options: { id: string; label: string }[] }
  | { type: "contact"; phone: string | null; whatsapp: string | null }
  | { type: "source"; kind: "faq" | "policy"; title: string };

export type Reply = { text: string; cards: Card[] };

export type ProductMentionData = {
  productId: string;
  variantId: string | null;
  productName: string;
  wasInStock: boolean;
};

/** What happened in one AI step (reading the message or writing the reply). */
export type AiStep = {
  status: "used" | "skipped" | "failed" | "rejected";
  note: string;
  ms: number;
  /** Why the validator refused the draft. */
  problems?: string[];
  draft?: string;
  /** The engine's own answer that the AI text was checked against. */
  facts?: string;
};

export type AiTrace = {
  model: string;
  understanding: AiStep;
  writing: AiStep;
  inputTokens: number;
  outputTokens: number;
};

/** Everything the "Why?" panel shows. */
export type Trace = {
  mode: "rule-based" | "ai";
  /** Null when AI was off for this message. */
  ai: AiTrace | null;
  language: Language;
  intent: Intent;
  reason: string;
  cues: string[];
  entities: {
    quantity: number | null;
    size: string | null;
    district: string | null;
    budget: number | null;
    choice: number | null;
    percentAsked: number | null;
    tags: string[];
    policyType: string | null;
  };
  productWords: string[];
  /** How earlier turns were used ("Applied 1 kg to: …"). */
  context: string[];
  matching: { decision: string; candidates: { name: string; score: number }[] } | null;
  faq: { candidates: { title: string; score: number }[]; used: string | null } | null;
  pricing: { decisions: OfferDecision[] } | null;
  delivery: {
    district: string;
    zone: string | null;
    viaDefaultZone: boolean;
    result: string;
  } | null;
  handler: string;
  escalated: boolean;
};

export type EngineResult = {
  reply: Reply;
  state: ConversationState;
  intent: Intent;
  outcome: Outcome;
  trace: Trace;
  mentions: ProductMentionData[];
};
