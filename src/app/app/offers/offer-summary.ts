import type { BulkTier } from "@/core/pricing";
import { formatPercent } from "@/core/pricing";
import { formatMoney } from "@/core/money/format";
import type { OfferListItem } from "@/server/repositories/offers";

export const OFFER_TYPE_LABEL = {
  PERCENT: "Percent off",
  BULK_TIER: "Bulk tier",
  BUNDLE: "Combo bundle",
} as const;

export function discountSummary(
  offer: Pick<OfferListItem, "type" | "percentBps" | "tiers" | "bundlePriceMinor">,
): string {
  if (offer.type === "PERCENT") return `${formatPercent(offer.percentBps ?? 0)}% off`;
  if (offer.type === "BULK_TIER") {
    const tiers = ((offer.tiers as BulkTier[] | null) ?? [])
      .slice()
      .sort((a, b) => a.minQty - b.minQty);
    return (
      tiers.map((t) => `${t.minQty}+ → ${formatPercent(t.percentBps)}%`).join(", ") || "No tiers"
    );
  }
  return `Set price ${formatMoney(offer.bundlePriceMinor ?? 0)}`;
}

export function appliesToSummary(offer: Pick<OfferListItem, "type" | "items">): string {
  return offer.items
    .map((i) => {
      const qty = offer.type === "BUNDLE" && i.quantity > 1 ? `${i.quantity} × ` : "";
      switch (i.scope) {
        case "ALL":
          return "All products";
        case "CATEGORY":
          return `Category: ${i.category?.name ?? "deleted"}`;
        case "PRODUCT":
          return `${i.product?.name ?? "deleted"} (all sizes)`;
        case "VARIANT":
          return `${qty}${i.variant ? `${i.variant.product.name} ${i.variant.name}` : "deleted"}`;
      }
    })
    .join(offer.type === "BUNDLE" ? " + " : ", ");
}
