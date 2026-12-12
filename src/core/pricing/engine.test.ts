import { describe, expect, it } from "vitest";
import { endOfDhakaDayExclusive, startOfDhakaDay } from "@/core/time/dhaka";
import {
  checkValidity,
  formatPercent,
  percentOf,
  priceCart,
  priceItem,
  tierFor,
  type OfferRule,
  type PricedItem,
} from "./index";

// ── Fixtures (Deshi Pantry, fictional) ──
const HONEY_CAT = "cat-honey";
const GHEE_CAT = "cat-ghee";

const honey500: PricedItem = {
  variantId: "v-honey-500",
  productId: "p-honey",
  categoryId: HONEY_CAT,
  label: "Mustard Flower Honey 500 g",
  unitPriceMinor: 52000,
};
const honey1kg: PricedItem = {
  ...honey500,
  variantId: "v-honey-1kg",
  label: "Mustard Flower Honey 1 kg",
  unitPriceMinor: 98000,
};
const sundarbanHoney: PricedItem = {
  variantId: "v-sundarban-500",
  productId: "p-sundarban",
  categoryId: HONEY_CAT,
  label: "Sundarban Honey 500 g",
  unitPriceMinor: 75000,
};
const ghee500: PricedItem = {
  variantId: "v-ghee-500",
  productId: "p-ghee",
  categoryId: GHEE_CAT,
  label: "Cow Ghee 500 g",
  unitPriceMinor: 145000,
};
const uncategorised: PricedItem = {
  variantId: "v-x",
  productId: "p-x",
  categoryId: null,
  label: "Gift Box",
  unitPriceMinor: 30000,
};

const NOW = new Date("2026-12-12T06:00:00Z"); // 12:00 Dhaka

function offer(partial: Partial<OfferRule> & Pick<OfferRule, "id" | "type">): OfferRule {
  return { name: partial.id, isActive: true, items: [{ scope: "ALL", quantity: 1 }], ...partial };
}

const bulkHoney = offer({
  id: "bulk-honey",
  name: "Honey bulk saver",
  type: "BULK_TIER",
  tiers: [
    { minQty: 3, percentBps: 1000 },
    { minQty: 6, percentBps: 1500 },
  ],
  conditions: "Applies to all honey sizes.",
  items: [{ scope: "CATEGORY", categoryId: HONEY_CAT, quantity: 1 }],
});
const winterHoney5 = offer({
  id: "winter-5",
  name: "Winter 5%",
  type: "PERCENT",
  percentBps: 500,
  items: [{ scope: "CATEGORY", categoryId: HONEY_CAT, quantity: 1 }],
});
const breakfastBundle = offer({
  id: "breakfast",
  name: "Breakfast combo",
  type: "BUNDLE",
  bundlePriceMinor: 180000,
  items: [
    { scope: "VARIANT", variantId: honey500.variantId, quantity: 1 },
    { scope: "VARIANT", variantId: ghee500.variantId, quantity: 1 },
  ],
});

describe("helpers", () => {
  it("percentOf rounds half up to the paisa", () => {
    expect(percentOf(156000, 1000)).toBe(15600);
    expect(percentOf(1005, 1000)).toBe(101); // 100.5 → 101
    expect(percentOf(1004, 1000)).toBe(100); // 100.4 → 100
    expect(percentOf(333, 3333)).toBe(111); // 110.99 → 111
    expect(percentOf(0, 5000)).toBe(0);
  });

  it("formatPercent drops trailing zeros", () => {
    expect(formatPercent(1000)).toBe("10");
    expect(formatPercent(1250)).toBe("12.5");
    expect(formatPercent(1)).toBe("0.01");
  });

  it("tierFor picks the highest tier reached, regardless of input order", () => {
    const tiers = [
      { minQty: 6, percentBps: 1500 },
      { minQty: 3, percentBps: 1000 },
    ];
    expect(tierFor(tiers, 2)).toBeNull();
    expect(tierFor(tiers, 3)?.percentBps).toBe(1000);
    expect(tierFor(tiers, 5)?.percentBps).toBe(1000);
    expect(tierFor(tiers, 6)?.percentBps).toBe(1500);
    expect(tierFor(tiers, 60)?.percentBps).toBe(1500);
  });
});

describe("scenario S2: 3 × 500 g mustard flower honey", () => {
  const quote = priceItem({ item: honey500, quantity: 3, offers: [bulkHoney], now: NOW });

  it("totals ৳1,404 with a 10% bulk discount", () => {
    expect(quote.subtotalMinor).toBe(156000);
    expect(quote.discountMinor).toBe(15600);
    expect(quote.totalMinor).toBe(140400);
  });

  it("produces the calculation lines and the condition", () => {
    expect(quote.lines).toEqual([
      {
        kind: "item",
        label: "Mustard Flower Honey 500 g",
        quantity: 3,
        unitPriceMinor: 52000,
        amountMinor: 156000,
      },
      {
        kind: "discount",
        label: "Honey bulk saver (10% off 3+)",
        offerId: "bulk-honey",
        amountMinor: 15600,
      },
    ]);
    expect(quote.conditions).toEqual(["Applies to all honey sizes."]);
    expect(quote.appliedOffers).toEqual([
      { id: "bulk-honey", name: "Honey bulk saver", type: "BULK_TIER" },
    ]);
  });
});

describe("bulk tiers", () => {
  it("gives nothing below the first tier, with a reason", () => {
    const quote = priceItem({ item: honey500, quantity: 2, offers: [bulkHoney], now: NOW });
    expect(quote.discountMinor).toBe(0);
    expect(quote.decisions[0]).toMatchObject({
      applied: false,
      reason: "Needs 3+ items (cart has 2)",
    });
  });

  it("switches to the next tier exactly at its boundary", () => {
    expect(
      priceItem({ item: honey500, quantity: 5, offers: [bulkHoney], now: NOW }).discountMinor,
    ).toBe(26000);
    expect(
      priceItem({ item: honey500, quantity: 6, offers: [bulkHoney], now: NOW }).discountMinor,
    ).toBe(46800);
  });

  it("counts quantity across all covered lines (2 + 1 honey = 3)", () => {
    const quote = priceCart({
      lines: [
        { item: honey500, quantity: 2 },
        { item: sundarbanHoney, quantity: 1 },
      ],
      offers: [bulkHoney],
      now: NOW,
    });
    // 10% of 104,000 + 10% of 75,000
    expect(quote.discountMinor).toBe(10400 + 7500);
    expect(quote.totalMinor).toBe(179000 - 17900);
  });

  it("doesn't count items outside its scope towards the tier", () => {
    const quote = priceCart({
      lines: [
        { item: honey500, quantity: 2 },
        { item: ghee500, quantity: 5 },
      ],
      offers: [bulkHoney],
      now: NOW,
    });
    expect(quote.discountMinor).toBe(0);
  });

  it("reports a missing tier setup", () => {
    const broken = offer({ id: "broken", type: "BULK_TIER", tiers: [] });
    const quote = priceItem({ item: honey500, quantity: 10, offers: [broken], now: NOW });
    expect(quote.decisions[0]?.reason).toBe("No discount tiers set");
  });
});

describe("percent offers and scopes", () => {
  it("applies a store-wide percent offer", () => {
    const all10 = offer({ id: "all10", type: "PERCENT", percentBps: 1000 });
    expect(priceItem({ item: ghee500, quantity: 1, offers: [all10], now: NOW }).totalMinor).toBe(
      130500,
    );
  });

  it("applies a product-scoped offer to every size of that product only", () => {
    const honeyOnly = offer({
      id: "p",
      type: "PERCENT",
      percentBps: 1000,
      items: [{ scope: "PRODUCT", productId: "p-honey", quantity: 1 }],
    });
    expect(
      priceItem({ item: honey1kg, quantity: 1, offers: [honeyOnly], now: NOW }).discountMinor,
    ).toBe(9800);
    expect(
      priceItem({ item: sundarbanHoney, quantity: 1, offers: [honeyOnly], now: NOW }).discountMinor,
    ).toBe(0);
  });

  it("applies a variant-scoped offer to that size only", () => {
    const only1kg = offer({
      id: "v",
      type: "PERCENT",
      percentBps: 2000,
      items: [{ scope: "VARIANT", variantId: honey1kg.variantId, quantity: 1 }],
    });
    expect(
      priceItem({ item: honey1kg, quantity: 1, offers: [only1kg], now: NOW }).discountMinor,
    ).toBe(19600);
    const miss = priceItem({ item: honey500, quantity: 1, offers: [only1kg], now: NOW });
    expect(miss.discountMinor).toBe(0);
    expect(miss.decisions[0]?.reason).toBe("Doesn't apply to these items");
  });

  it("never matches a category offer to an uncategorised product", () => {
    expect(
      priceItem({ item: uncategorised, quantity: 1, offers: [winterHoney5], now: NOW })
        .discountMinor,
    ).toBe(0);
  });

  it("supports offers with several targets", () => {
    const multi = offer({
      id: "multi",
      type: "PERCENT",
      percentBps: 1000,
      items: [
        { scope: "CATEGORY", categoryId: GHEE_CAT, quantity: 1 },
        { scope: "VARIANT", variantId: honey500.variantId, quantity: 1 },
      ],
    });
    const quote = priceCart({
      lines: [
        { item: honey500, quantity: 1 },
        { item: ghee500, quantity: 1 },
      ],
      offers: [multi],
      now: NOW,
    });
    expect(quote.discountMinor).toBe(5200 + 14500);
  });
});

describe("best offer selection (no stacking)", () => {
  it("picks the bigger discount and explains the rejected offer", () => {
    const quote = priceItem({
      item: honey500,
      quantity: 3,
      offers: [winterHoney5, bulkHoney],
      now: NOW,
    });
    expect(quote.discountMinor).toBe(15600);
    expect(quote.decisions).toEqual([
      expect.objectContaining({
        offerId: "winter-5",
        applied: false,
        discountMinor: 7800,
        reason: "Another offer gives a bigger discount",
      }),
      expect.objectContaining({ offerId: "bulk-honey", applied: true, discountMinor: 15600 }),
    ]);
  });

  it("uses the percent offer when the bulk tier isn't reached", () => {
    const quote = priceItem({
      item: honey500,
      quantity: 2,
      offers: [winterHoney5, bulkHoney],
      now: NOW,
    });
    expect(quote.discountMinor).toBe(5200);
    expect(quote.appliedOffers.map((o) => o.id)).toEqual(["winter-5"]);
  });

  it("never stacks two offers on the same line", () => {
    const a = offer({ id: "a", type: "PERCENT", percentBps: 1000 });
    const b = offer({ id: "b", type: "PERCENT", percentBps: 1000 });
    const quote = priceItem({ item: ghee500, quantity: 1, offers: [a, b], now: NOW });
    expect(quote.discountMinor).toBe(14500);
    expect(quote.appliedOffers.map((o) => o.id)).toEqual(["a"]); // tie → first listed
  });

  it("can apply different offers to different lines", () => {
    const ghee10 = offer({
      id: "ghee10",
      type: "PERCENT",
      percentBps: 1000,
      items: [{ scope: "CATEGORY", categoryId: GHEE_CAT, quantity: 1 }],
    });
    const quote = priceCart({
      lines: [
        { item: honey500, quantity: 1 },
        { item: ghee500, quantity: 1 },
      ],
      offers: [winterHoney5, ghee10],
      now: NOW,
    });
    expect(quote.discountMinor).toBe(2600 + 14500);
    expect(quote.appliedOffers.map((o) => o.id)).toEqual(["winter-5", "ghee10"]);
  });
});

describe("validity window (Asia/Dhaka)", () => {
  const endsDec31 = offer({
    id: "ny",
    type: "PERCENT",
    percentBps: 1000,
    startsAt: startOfDhakaDay("2026-12-01"),
    endsAt: endOfDhakaDayExclusive("2026-12-31"),
  });

  it("is valid on the last day until 23:59:59 Dhaka time", () => {
    expect(checkValidity(endsDec31, new Date("2026-12-31T17:59:59Z")).valid).toBe(true);
  });

  it("expires at midnight Dhaka time (18:00 UTC)", () => {
    const result = checkValidity(endsDec31, new Date("2026-12-31T18:00:00Z"));
    expect(result).toEqual({ valid: false, reason: "Expired (ended 31 Dec 2026)" });
  });

  it("starts at midnight Dhaka time on its first day", () => {
    expect(checkValidity(endsDec31, new Date("2026-11-30T17:59:59Z"))).toEqual({
      valid: false,
      reason: "Not started yet (starts 1 Dec 2026)",
    });
    expect(checkValidity(endsDec31, new Date("2026-11-30T18:00:00Z")).valid).toBe(true);
  });

  it("ignores offers turned off by the store", () => {
    const off = offer({ id: "off", type: "PERCENT", percentBps: 5000, isActive: false });
    const quote = priceItem({ item: ghee500, quantity: 1, offers: [off], now: NOW });
    expect(quote.discountMinor).toBe(0);
    expect(quote.decisions[0]).toMatchObject({ applied: false, reason: "Turned off by the store" });
  });

  it("an expired bigger offer loses to a valid smaller one", () => {
    const expired = offer({
      id: "old",
      type: "PERCENT",
      percentBps: 5000,
      endsAt: new Date("2026-01-01T00:00:00Z"),
    });
    const quote = priceItem({
      item: honey500,
      quantity: 1,
      offers: [expired, winterHoney5],
      now: NOW,
    });
    expect(quote.appliedOffers.map((o) => o.id)).toEqual(["winter-5"]);
    expect(quote.decisions[0]?.reason).toMatch(/^Expired/);
  });

  it("treats open-ended offers as always valid", () => {
    expect(checkValidity(offer({ id: "open", type: "PERCENT", percentBps: 100 }), NOW).valid).toBe(
      true,
    );
  });
});

describe("bundles", () => {
  it("applies a complete bundle at its fixed price", () => {
    const quote = priceCart({
      lines: [
        { item: honey500, quantity: 1 },
        { item: ghee500, quantity: 1 },
      ],
      offers: [breakfastBundle],
      now: NOW,
    });
    expect(quote.subtotalMinor).toBe(197000);
    expect(quote.totalMinor).toBe(180000);
    expect(quote.lines.at(-1)).toEqual({
      kind: "bundle",
      label: "Breakfast combo (bundle × 1)",
      offerId: "breakfast",
      sets: 1,
      amountMinor: 17000,
    });
  });

  it("explains an incomplete bundle", () => {
    const quote = priceItem({ item: honey500, quantity: 1, offers: [breakfastBundle], now: NOW });
    expect(quote.discountMinor).toBe(0);
    expect(quote.decisions[0]?.reason).toBe(
      "Bundle incomplete: also needs 1 × another bundle item",
    );
  });

  it("applies as many full sets as the cart allows; extra units pay full price", () => {
    const quote = priceCart({
      lines: [
        { item: honey500, quantity: 3 },
        { item: ghee500, quantity: 2 },
      ],
      offers: [breakfastBundle],
      now: NOW,
    });
    expect(quote.discountMinor).toBe(17000 * 2);
    expect(quote.totalMinor).toBe(180000 * 2 + 52000);
  });

  it("respects per-item bundle quantities (2 honey + 1 ghee per set)", () => {
    const twoPlusOne = offer({
      id: "2+1",
      type: "BUNDLE",
      bundlePriceMinor: 220000,
      items: [
        { scope: "VARIANT", variantId: honey500.variantId, quantity: 2 },
        { scope: "VARIANT", variantId: ghee500.variantId, quantity: 1 },
      ],
    });
    const short = priceCart({
      lines: [
        { item: honey500, quantity: 1 },
        { item: ghee500, quantity: 1 },
      ],
      offers: [twoPlusOne],
      now: NOW,
    });
    expect(short.decisions[0]?.reason).toBe(
      "Bundle incomplete: also needs 2 × Mustard Flower Honey 500 g",
    );
    const full = priceCart({
      lines: [
        { item: honey500, quantity: 2 },
        { item: ghee500, quantity: 1 },
      ],
      offers: [twoPlusOne],
      now: NOW,
    });
    expect(full.totalMinor).toBe(220000);
  });

  it("ignores a bundle that isn't cheaper than buying separately", () => {
    const pricey = { ...breakfastBundle, id: "pricey", bundlePriceMinor: 200000 };
    const quote = priceCart({
      lines: [
        { item: honey500, quantity: 1 },
        { item: ghee500, quantity: 1 },
      ],
      offers: [pricey],
      now: NOW,
    });
    expect(quote.totalMinor).toBe(197000);
    expect(quote.decisions[0]?.reason).toBe("Bundle price isn't lower than buying separately");
  });

  it("rejects a bundle with fewer than two items", () => {
    const single = offer({
      id: "single",
      type: "BUNDLE",
      bundlePriceMinor: 1000,
      items: [{ scope: "VARIANT", variantId: honey500.variantId, quantity: 1 }],
    });
    expect(
      priceItem({ item: honey500, quantity: 1, offers: [single], now: NOW }).decisions[0]?.reason,
    ).toBe("Bundle is not set up completely");
  });

  it("prefers item offers when they save more than the bundle", () => {
    const all20 = offer({ id: "all20", type: "PERCENT", percentBps: 2000 });
    const quote = priceCart({
      lines: [
        { item: honey500, quantity: 1 },
        { item: ghee500, quantity: 1 },
      ],
      offers: [breakfastBundle, all20],
      now: NOW,
    });
    // 20% of 197,000 = 39,400 > bundle saving 17,000
    expect(quote.discountMinor).toBe(39400);
    expect(quote.decisions[0]).toMatchObject({
      offerId: "breakfast",
      applied: false,
      reason: "Item offers give a bigger saving",
    });
  });

  it("combines a bundle with item offers on the leftover units", () => {
    const ghee10 = offer({
      id: "ghee10",
      type: "PERCENT",
      percentBps: 1000,
      items: [{ scope: "CATEGORY", categoryId: GHEE_CAT, quantity: 1 }],
    });
    const quote = priceCart({
      lines: [
        { item: honey500, quantity: 1 },
        { item: ghee500, quantity: 2 },
      ],
      offers: [breakfastBundle, ghee10],
      now: NOW,
    });
    // bundle saves 17,000; leftover ghee gets 10% (14,500) → 31,500
    // vs. no bundle: ghee10 on 2 ghee = 29,000
    expect(quote.discountMinor).toBe(31500);
    expect(quote.appliedOffers.map((o) => o.id)).toEqual(["breakfast", "ghee10"]);
  });

  it("re-evaluates bulk tiers on units left after the bundle", () => {
    // 4 honey + 1 ghee: bundle takes 1 honey → 3 left → still 10% tier.
    const quote = priceCart({
      lines: [
        { item: honey500, quantity: 4 },
        { item: ghee500, quantity: 1 },
      ],
      offers: [breakfastBundle, bulkHoney],
      now: NOW,
    });
    // with bundle: 17,000 + 10% of 156,000 = 32,600; without: 10% of 208,000 = 20,800
    expect(quote.discountMinor).toBe(32600);
  });
});

describe("cart edge cases", () => {
  it("returns zero totals for an empty cart", () => {
    const quote = priceCart({ lines: [], offers: [bulkHoney], now: NOW });
    expect(quote).toMatchObject({
      subtotalMinor: 0,
      discountMinor: 0,
      totalMinor: 0,
      lines: [],
      appliedOffers: [],
    });
  });

  it("drops zero-quantity lines", () => {
    const quote = priceCart({
      lines: [
        { item: honey500, quantity: 0 },
        { item: ghee500, quantity: 1 },
      ],
      offers: [],
      now: NOW,
    });
    expect(quote.lines).toHaveLength(1);
    expect(quote.totalMinor).toBe(145000);
  });

  it("totals always equal subtotal minus discount and stay integers", () => {
    const odd = offer({ id: "odd", type: "PERCENT", percentBps: 333 });
    const quote = priceCart({
      lines: [{ item: { ...ghee500, unitPriceMinor: 99999 }, quantity: 7 }],
      offers: [odd],
      now: NOW,
    });
    expect(Number.isInteger(quote.discountMinor)).toBe(true);
    expect(quote.totalMinor).toBe(quote.subtotalMinor - quote.discountMinor);
    expect(quote.discountMinor).toBe(percentOf(699993, 333));
  });

  it("keeps decisions in the order the offers were given", () => {
    const quote = priceItem({
      item: honey500,
      quantity: 3,
      offers: [bulkHoney, breakfastBundle, winterHoney5],
      now: NOW,
    });
    expect(quote.decisions.map((d) => d.offerId)).toEqual(["bulk-honey", "breakfast", "winter-5"]);
  });

  it("only lists conditions of applied offers", () => {
    const quote = priceItem({
      item: honey500,
      quantity: 1,
      offers: [bulkHoney, winterHoney5],
      now: NOW,
    });
    expect(quote.conditions).toEqual([]);
  });
});
