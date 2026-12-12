export type OfferType = "PERCENT" | "BULK_TIER" | "BUNDLE";
export type OfferScope = "ALL" | "CATEGORY" | "PRODUCT" | "VARIANT";

export type BulkTier = { minQty: number; percentBps: number };

export type OfferTarget = {
  scope: OfferScope;
  categoryId?: string | null;
  productId?: string | null;
  variantId?: string | null;
  /** Units per bundle set (BUNDLE only). */
  quantity: number;
};

export type OfferRule = {
  id: string;
  name: string;
  type: OfferType;
  percentBps?: number | null;
  tiers?: readonly BulkTier[] | null;
  bundlePriceMinor?: number | null;
  conditions?: string | null;
  startsAt?: Date | null;
  endsAt?: Date | null;
  isActive: boolean;
  items: readonly OfferTarget[];
};

export type PricedItem = {
  variantId: string;
  productId: string;
  categoryId: string | null;
  /** e.g. "Mustard Flower Honey 500 g" */
  label: string;
  unitPriceMinor: number;
};

export type CartLine = { item: PricedItem; quantity: number };

export type CalcLine =
  | { kind: "item"; label: string; quantity: number; unitPriceMinor: number; amountMinor: number }
  | { kind: "discount"; label: string; offerId: string; amountMinor: number }
  | { kind: "bundle"; label: string; offerId: string; sets: number; amountMinor: number };

export type OfferDecision = {
  offerId: string;
  name: string;
  type: OfferType;
  applied: boolean;
  /** Discount this offer would give on its own (0 when it doesn't apply). */
  discountMinor: number;
  reason: string;
};

export type CartQuote = {
  subtotalMinor: number;
  discountMinor: number;
  totalMinor: number;
  /** Offers that were used (one per line at most; a bundle covers its lines). */
  appliedOffers: { id: string; name: string; type: OfferType }[];
  lines: CalcLine[];
  decisions: OfferDecision[];
  /** Conditions text of applied offers, shown to the customer. */
  conditions: string[];
};
