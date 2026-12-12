import { BookOpen, MessageCircle, Phone, Tag, Truck } from "lucide-react";
import type { Card, DeliveryCardData, ProductCardData } from "@/core/engine/types";
import { formatMoney } from "@/core/money/format";
import { PriceBreakdown } from "@/components/pricing/price-breakdown";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * The cards under a bot reply. Shared by the Playground and (Phase 5) the widget,
 * so owners see exactly what customers see.
 */
export function MessageCards({
  cards,
  onChoice,
  disabled,
}: {
  cards: readonly Card[];
  onChoice?: (index: number, label: string) => void;
  disabled?: boolean;
}) {
  if (cards.length === 0) return null;
  return (
    <div className="mt-2 space-y-2">
      {cards.map((card, i) => {
        switch (card.type) {
          case "products":
            return (
              <div key={i} className="grid gap-2 sm:grid-cols-2">
                {card.items.map((item) => (
                  <ProductCard key={item.productId} product={item} />
                ))}
              </div>
            );
          case "price":
            return (
              <div key={i} className="rounded-lg border bg-card p-3">
                <PriceBreakdown quote={card.quote} />
              </div>
            );
          case "delivery":
            return <DeliveryCard key={i} delivery={card.delivery} />;
          case "choices":
            return (
              <ChoiceChips key={i} options={card.options} onChoice={onChoice} disabled={disabled} />
            );
          case "contact":
            return <ContactButtons key={i} phone={card.phone} whatsapp={card.whatsapp} />;
          case "source":
            return (
              <p key={i} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <BookOpen className="size-3.5" aria-hidden />
                Source: {card.kind === "faq" ? "FAQ" : "Policy"} · {card.title}
              </p>
            );
        }
      })}
    </div>
  );
}

const STOCK_TEXT = {
  IN_STOCK: { label: "In stock", className: "text-success" },
  NOT_TRACKED: { label: "Available", className: "text-success" },
  LOW_STOCK: { label: "Low stock", className: "text-warning" },
  OUT_OF_STOCK: { label: "Out of stock", className: "text-destructive" },
} as const;

export function ProductCard({ product }: { product: ProductCardData }) {
  const highlighted = product.variants.find((v) => v.id === product.highlightVariantId);
  const variants = highlighted ? [highlighted] : product.variants;
  return (
    <div className="rounded-lg border bg-card p-3 text-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-medium">{product.name}</p>
          {product.alternativeFor ? (
            <p className="text-xs text-muted-foreground">Instead of {product.alternativeFor}</p>
          ) : (
            product.categoryName && (
              <p className="text-xs text-muted-foreground">{product.categoryName}</p>
            )
          )}
        </div>
      </div>
      <ul className="mt-2 space-y-1">
        {variants.map((v) => {
          const stock = STOCK_TEXT[v.stock];
          return (
            <li key={v.id} className="flex items-baseline justify-between gap-2">
              <span
                className={cn(v.stock === "OUT_OF_STOCK" && "text-muted-foreground line-through")}
              >
                {v.name}
              </span>
              <span className="flex items-baseline gap-2 tabular-nums">
                {v.compareAtMinor && (
                  <span className="text-xs text-muted-foreground line-through">
                    {formatMoney(v.compareAtMinor)}
                  </span>
                )}
                <span className="font-medium">{formatMoney(v.priceMinor)}</span>
                <span className={cn("text-xs", stock.className)}>
                  {v.stockQty !== null ? `${v.stockQty} left` : stock.label}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      {product.offers.length > 0 && (
        <ul className="mt-2 space-y-0.5 border-t pt-2">
          {product.offers.map((o) => (
            <li key={o} className="flex gap-1.5 text-xs text-success">
              <Tag className="mt-0.5 size-3 shrink-0" aria-hidden />
              {o}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function DeliveryCard({ delivery }: { delivery: DeliveryCardData }) {
  return (
    <div className="flex gap-3 rounded-lg border bg-card p-3 text-sm">
      <Truck className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
      <div className="space-y-0.5">
        <p className="font-medium">
          {delivery.districtEn} · {delivery.zoneName}
        </p>
        <p>
          {delivery.free ? "Free delivery" : formatMoney(delivery.chargeMinor)} ·{" "}
          {delivery.minDays === delivery.maxDays
            ? `${delivery.minDays} days`
            : `${delivery.minDays}–${delivery.maxDays} days`}{" "}
          · {delivery.cod ? "Cash on delivery" : "Advance payment"}
        </p>
        {delivery.freeAboveMinor !== null && !delivery.free && (
          <p className="text-xs text-muted-foreground">
            Free from {formatMoney(delivery.freeAboveMinor)}
          </p>
        )}
      </div>
    </div>
  );
}

export function ChoiceChips({
  options,
  onChoice,
  disabled,
}: {
  options: readonly { id: string; label: string }[];
  onChoice?: (index: number, label: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Choose an option">
      {options.map((o, i) => (
        <Button
          key={o.id}
          type="button"
          size="sm"
          variant="outline"
          className="h-7 rounded-full"
          disabled={disabled || !onChoice}
          onClick={() => onChoice?.(i + 1, o.label)}
        >
          {o.label}
        </Button>
      ))}
    </div>
  );
}

/** "01700-000000" → "8801700000000" for wa.me links. */
function waNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.startsWith("0") ? `88${digits}` : digits;
}

export function ContactButtons({
  phone,
  whatsapp,
}: {
  phone: string | null;
  whatsapp: string | null;
}) {
  if (!phone && !whatsapp) {
    return (
      <p className="text-xs text-muted-foreground">
        The store hasn&apos;t added a phone number yet.
      </p>
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      {phone && (
        <Button asChild size="sm" variant="outline">
          <a href={`tel:${phone.replace(/[^\d+]/g, "")}`}>
            <Phone aria-hidden /> Call {phone}
          </a>
        </Button>
      )}
      {whatsapp && (
        <Button asChild size="sm" variant="outline">
          <a href={`https://wa.me/${waNumber(whatsapp)}`} target="_blank" rel="noreferrer">
            <MessageCircle aria-hidden /> WhatsApp
          </a>
        </Button>
      )}
    </div>
  );
}
