import { formatDhakaDate } from "@/core/time/dhaka";
import type {
  BulkTier,
  CalcLine,
  CartLine,
  CartQuote,
  OfferDecision,
  OfferRule,
  OfferTarget,
  PricedItem,
} from "./types";

/**
 * Pricing engine: "data decides, AI talks".
 *
 * Rules (documented in docs/TECHNICAL_ARCHITECTURE.md §5.3):
 * - Offers don't stack. Each cart line gets at most one PERCENT/BULK_TIER offer: the one
 *   giving that line the biggest discount.
 * - A BUNDLE replaces item offers on the units it covers. The engine tries "no bundle" and
 *   each complete bundle, and keeps whichever gives the lowest total.
 * - Bulk tiers count the quantity across every cart line the offer covers.
 * - Percent discounts round to the nearest paisa, half up, per line.
 * - Ties go to the offer listed first (stable, deterministic).
 */

type ValidityResult = { valid: true } | { valid: false; reason: string };

export function checkValidity(offer: OfferRule, now: Date): ValidityResult {
  if (!offer.isActive) return { valid: false, reason: "Turned off by the store" };
  if (offer.startsAt && now < offer.startsAt) {
    return { valid: false, reason: `Not started yet (starts ${formatDhakaDate(offer.startsAt)})` };
  }
  if (offer.endsAt && now >= offer.endsAt) {
    return {
      valid: false,
      reason: `Expired (ended ${formatDhakaDate(new Date(offer.endsAt.getTime() - 1))})`,
    };
  }
  return { valid: true };
}

export function targetMatches(target: OfferTarget, item: PricedItem): boolean {
  switch (target.scope) {
    case "ALL":
      return true;
    case "CATEGORY":
      return !!target.categoryId && target.categoryId === item.categoryId;
    case "PRODUCT":
      return !!target.productId && target.productId === item.productId;
    case "VARIANT":
      return !!target.variantId && target.variantId === item.variantId;
  }
}

export function offerCovers(offer: OfferRule, item: PricedItem): boolean {
  return offer.items.some((t) => targetMatches(t, item));
}

/** Half-up rounding of amount × bps / 10,000 (amount and result in paisa). */
export function percentOf(amountMinor: number, bps: number): number {
  return Math.floor((amountMinor * bps) / 10_000 + 0.5);
}

/** "10", "12.5" */
export function formatPercent(bps: number): string {
  return String(Number((bps / 100).toFixed(2)));
}

export function sortTiers(tiers: readonly BulkTier[]): BulkTier[] {
  return [...tiers].sort((a, b) => a.minQty - b.minQty);
}

/** Highest tier reached by the quantity, or null. */
export function tierFor(tiers: readonly BulkTier[], quantity: number): BulkTier | null {
  let reached: BulkTier | null = null;
  for (const tier of sortTiers(tiers)) {
    if (quantity >= tier.minQty) reached = tier;
  }
  return reached;
}

type ItemOfferResult = {
  offer: OfferRule;
  /** Discount per cart line index (only lines the offer covers). */
  perLine: Map<number, number>;
  label: string;
  /** Why it gives nothing, when perLine is empty. */
  reason: string | null;
  summary: string;
};

/** Evaluate a PERCENT or BULK_TIER offer against a cart. */
function evaluateItemOffer(offer: OfferRule, lines: readonly CartLine[]): ItemOfferResult {
  const covered = lines
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => line.quantity > 0 && offerCovers(offer, line.item));
  const perLine = new Map<number, number>();

  if (covered.length === 0) {
    return {
      offer,
      perLine,
      label: offer.name,
      reason: "Doesn't apply to these items",
      summary: "",
    };
  }

  let bps: number;
  let label: string;
  let summary: string;

  if (offer.type === "PERCENT") {
    bps = offer.percentBps ?? 0;
    label = `${offer.name} (${formatPercent(bps)}% off)`;
    summary = `${formatPercent(bps)}% off`;
  } else {
    const tiers = offer.tiers ?? [];
    const totalQty = covered.reduce((sum, { line }) => sum + line.quantity, 0);
    const tier = tierFor(tiers, totalQty);
    if (!tier) {
      const first = sortTiers(tiers)[0];
      const reason = first
        ? `Needs ${first.minQty}+ items (cart has ${totalQty})`
        : "No discount tiers set";
      return { offer, perLine, label: offer.name, reason, summary: "" };
    }
    bps = tier.percentBps;
    label = `${offer.name} (${formatPercent(bps)}% off ${tier.minQty}+)`;
    summary = `${formatPercent(bps)}% off for ${tier.minQty}+ (cart has ${totalQty})`;
  }

  for (const { line, index } of covered) {
    const discount = percentOf(line.item.unitPriceMinor * line.quantity, bps);
    if (discount > 0) perLine.set(index, discount);
  }
  return { offer, perLine, label, reason: perLine.size ? null : "Gives no discount", summary };
}

type ItemAssignment = {
  /** Chosen offer per line index. */
  chosen: Map<number, { result: ItemOfferResult; discount: number }>;
  totalDiscount: number;
};

/** For each line, the item offer with the biggest discount (ties: first listed). */
function assignItemOffers(results: readonly ItemOfferResult[], lineCount: number): ItemAssignment {
  const chosen: ItemAssignment["chosen"] = new Map();
  for (let index = 0; index < lineCount; index++) {
    for (const result of results) {
      const discount = result.perLine.get(index) ?? 0;
      const current = chosen.get(index);
      if (discount > 0 && (!current || discount > current.discount)) {
        chosen.set(index, { result, discount });
      }
    }
  }
  let totalDiscount = 0;
  for (const { discount } of chosen.values()) totalDiscount += discount;
  return { chosen, totalDiscount };
}

type BundleResult =
  | {
      ok: true;
      offer: OfferRule;
      sets: number;
      /** Units taken from each cart line index. */
      unitsUsed: Map<number, number>;
      savingMinor: number;
    }
  | { ok: false; offer: OfferRule; reason: string };

function evaluateBundle(offer: OfferRule, lines: readonly CartLine[]): BundleResult {
  const parts = offer.items.filter((t) => t.scope === "VARIANT" && t.variantId);
  if (parts.length < 2 || offer.bundlePriceMinor == null) {
    return { ok: false, offer, reason: "Bundle is not set up completely" };
  }

  let sets = Number.POSITIVE_INFINITY;
  const missing: string[] = [];
  const lineIndexByPart: number[] = [];
  let normalPerSet = 0;

  for (const part of parts) {
    const index = lines.findIndex((l) => l.item.variantId === part.variantId);
    const line = lines[index];
    if (!line || line.quantity < part.quantity) {
      missing.push(
        line ? `${part.quantity} × ${line.item.label}` : `${part.quantity} × another bundle item`,
      );
      sets = 0;
      continue;
    }
    lineIndexByPart.push(index);
    sets = Math.min(sets, Math.floor(line.quantity / part.quantity));
    normalPerSet += line.item.unitPriceMinor * part.quantity;
  }

  if (missing.length > 0 || sets === 0) {
    return { ok: false, offer, reason: `Bundle incomplete: also needs ${missing.join(", ")}` };
  }

  const savingPerSet = normalPerSet - offer.bundlePriceMinor;
  if (savingPerSet <= 0) {
    return { ok: false, offer, reason: "Bundle price isn't lower than buying separately" };
  }

  const unitsUsed = new Map<number, number>();
  parts.forEach((part, i) => {
    const index = lineIndexByPart[i]!;
    unitsUsed.set(index, (unitsUsed.get(index) ?? 0) + part.quantity * sets);
  });
  return { ok: true, offer, sets, unitsUsed, savingMinor: savingPerSet * sets };
}

type Option = {
  bundle: Extract<BundleResult, { ok: true }> | null;
  residualLines: CartLine[];
  itemResults: ItemOfferResult[];
  assignment: ItemAssignment;
  totalDiscount: number;
};

export function priceCart(params: {
  lines: readonly CartLine[];
  offers: readonly OfferRule[];
  now: Date;
}): CartQuote {
  const lines = params.lines.filter((l) => l.quantity > 0);
  const decisions: OfferDecision[] = [];

  const valid: OfferRule[] = [];
  for (const offer of params.offers) {
    const validity = checkValidity(offer, params.now);
    if (validity.valid) valid.push(offer);
    else
      decisions.push({
        offerId: offer.id,
        name: offer.name,
        type: offer.type,
        applied: false,
        discountMinor: 0,
        reason: validity.reason,
      });
  }

  const itemOffers = valid.filter((o) => o.type !== "BUNDLE");
  const bundleOffers = valid.filter((o) => o.type === "BUNDLE");

  const buildOption = (bundle: Option["bundle"]): Option => {
    const residualLines = lines.map((line, index) => ({
      item: line.item,
      quantity: line.quantity - (bundle?.unitsUsed.get(index) ?? 0),
    }));
    const itemResults = itemOffers.map((o) => evaluateItemOffer(o, residualLines));
    const assignment = assignItemOffers(itemResults, residualLines.length);
    return {
      bundle,
      residualLines,
      itemResults,
      assignment,
      totalDiscount: assignment.totalDiscount + (bundle?.savingMinor ?? 0),
    };
  };

  const baseline = buildOption(null);
  const bundleResults = bundleOffers.map((o) => evaluateBundle(o, lines));
  let best = baseline;
  for (const result of bundleResults) {
    if (!result.ok) continue;
    const option = buildOption(result);
    if (option.totalDiscount > best.totalDiscount) best = option;
  }

  // ── Decisions for valid offers ──
  const appliedItemOfferIds = new Set(
    [...best.assignment.chosen.values()].map(({ result }) => result.offer.id),
  );
  for (const result of baseline.itemResults) {
    const standalone = [...result.perLine.values()].reduce((a, b) => a + b, 0);
    const applied = appliedItemOfferIds.has(result.offer.id);
    const bestResult = best.itemResults.find((r) => r.offer.id === result.offer.id)!;
    decisions.push({
      offerId: result.offer.id,
      name: result.offer.name,
      type: result.offer.type,
      applied,
      discountMinor: applied
        ? [...best.assignment.chosen.values()]
            .filter(({ result: r }) => r.offer.id === result.offer.id)
            .reduce((sum, { discount }) => sum + discount, 0)
        : standalone,
      reason: applied
        ? `Applied: ${bestResult.summary}`
        : (result.reason ??
          (best.bundle
            ? "A bundle gives a bigger saving"
            : "Another offer gives a bigger discount")),
    });
  }
  for (const result of bundleResults) {
    const applied = result.ok && best.bundle?.offer.id === result.offer.id;
    decisions.push({
      offerId: result.offer.id,
      name: result.offer.name,
      type: "BUNDLE",
      applied,
      discountMinor: result.ok ? result.savingMinor : 0,
      reason: !result.ok
        ? result.reason
        : applied
          ? `Applied: bundle × ${result.sets}`
          : "Item offers give a bigger saving",
    });
  }
  // Keep decisions in the order offers were given.
  const order = new Map(params.offers.map((o, i) => [o.id, i]));
  decisions.sort((a, b) => (order.get(a.offerId) ?? 0) - (order.get(b.offerId) ?? 0));

  // ── Calculation lines ──
  const calc: CalcLine[] = lines.map((line) => ({
    kind: "item",
    label: line.item.label,
    quantity: line.quantity,
    unitPriceMinor: line.item.unitPriceMinor,
    amountMinor: line.item.unitPriceMinor * line.quantity,
  }));
  if (best.bundle) {
    calc.push({
      kind: "bundle",
      label: `${best.bundle.offer.name} (bundle × ${best.bundle.sets})`,
      offerId: best.bundle.offer.id,
      sets: best.bundle.sets,
      amountMinor: best.bundle.savingMinor,
    });
  }
  const discountByOffer = new Map<string, { label: string; amount: number }>();
  for (const { result, discount } of best.assignment.chosen.values()) {
    const entry = discountByOffer.get(result.offer.id) ?? { label: result.label, amount: 0 };
    entry.amount += discount;
    discountByOffer.set(result.offer.id, entry);
  }
  for (const [offerId, { label, amount }] of discountByOffer) {
    calc.push({ kind: "discount", label, offerId, amountMinor: amount });
  }

  const subtotalMinor = lines.reduce((sum, l) => sum + l.item.unitPriceMinor * l.quantity, 0);
  const appliedOffers = params.offers
    .filter((o) => o.id === best.bundle?.offer.id || discountByOffer.has(o.id))
    .map((o) => ({ id: o.id, name: o.name, type: o.type }));

  return {
    subtotalMinor,
    discountMinor: best.totalDiscount,
    totalMinor: subtotalMinor - best.totalDiscount,
    appliedOffers,
    lines: calc,
    decisions,
    conditions: params.offers
      .filter((o) => appliedOffers.some((a) => a.id === o.id) && o.conditions)
      .map((o) => o.conditions!.trim()),
  };
}

/** Convenience for the common case: one variant, some quantity. */
export function priceItem(params: {
  item: PricedItem;
  quantity: number;
  offers: readonly OfferRule[];
  now: Date;
}): CartQuote {
  return priceCart({
    lines: [{ item: params.item, quantity: params.quantity }],
    offers: params.offers,
    now: params.now,
  });
}
