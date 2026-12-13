import { BookOpen, ExternalLink, MessageCircle, Phone, Tag, Truck } from "lucide-react";
import type { Card, DeliveryCardData, ProductCardData } from "@/core/engine/types";
import { formatMoney } from "@/core/money/format";
import { PriceBreakdown } from "@/components/pricing/price-breakdown";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CARD_TEXT, type CardLanguage } from "./card-text";

/**
 * The cards under a bot reply. Shared by the Playground and the widget,
 * so owners see exactly what customers see.
 */
export function MessageCards({
  cards,
  onChoice,
  disabled,
  language = "en",
}: {
  cards: readonly Card[];
  language?: CardLanguage;
  onChoice?: (index: number, label: string) => void;
  disabled?: boolean;
}) {
  if (cards.length === 0) return null;
  const t = CARD_TEXT[language];
  return (
    <div className="mt-2 space-y-2">
      {cards.map((card, i) => {
        switch (card.type) {
          case "products":
            return <ProductCards key={i} items={card.items} language={language} />;
          case "price":
            return (
              <div key={i} className="rounded-lg border bg-card p-3">
                <PriceBreakdown quote={card.quote} language={language} />
              </div>
            );
          case "delivery":
            return <DeliveryCard key={i} delivery={card.delivery} language={language} />;
          case "choices":
            return (
              <ChoiceChips
                key={i}
                options={card.options}
                onChoice={onChoice}
                disabled={disabled}
                language={language}
              />
            );
          case "contact":
            return (
              <ContactButtons
                key={i}
                phone={card.phone}
                whatsapp={card.whatsapp}
                language={language}
              />
            );
          case "source":
            return (
              <p key={i} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <BookOpen className="size-3.5" aria-hidden />
                {t.source}: {card.kind === "faq" ? t.faq : t.policy} · {card.title}
              </p>
            );
        }
      })}
    </div>
  );
}

const STOCK_COLOR = {
  IN_STOCK: "text-success",
  NOT_TRACKED: "text-success",
  LOW_STOCK: "text-warning",
  OUT_OF_STOCK: "text-destructive",
} as const;

/** One product fills the width; more than one scrolls sideways, so the chat stays short. */
function ProductCards({
  items,
  language,
}: {
  items: readonly ProductCardData[];
  language: CardLanguage;
}) {
  if (items.length === 1) return <ProductCard product={items[0]!} language={language} />;
  return (
    // "relative" keeps the hidden screen-reader texts inside the scrolling area.
    <ul
      className="relative flex snap-x gap-2 overflow-x-auto rounded-lg pb-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      aria-label={CARD_TEXT[language].products}
      tabIndex={0}
    >
      {items.map((item) => (
        <li key={item.productId} className="flex w-64 max-w-[85%] shrink-0 snap-start">
          <ProductCard product={item} language={language} />
        </li>
      ))}
    </ul>
  );
}

/** Only web links: the address comes from the store's data. */
const webUrl = (url: string | null) => (url && /^https?:\/\//i.test(url) ? url : null);

export function ProductCard({
  product,
  language = "en",
}: {
  product: ProductCardData;
  language?: CardLanguage;
}) {
  const t = CARD_TEXT[language];
  const image = webUrl(product.imageUrl);
  const link = webUrl(product.productUrl);
  const highlighted = product.variants.find((v) => v.id === product.highlightVariantId);
  const variants = highlighted ? [highlighted] : product.variants;
  return (
    <div className="flex w-full min-w-0 flex-col rounded-lg border bg-card p-3 text-sm">
      <div className="flex items-start gap-3">
        {image && (
          // Store images can live on any website, so next/image can't optimise them.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt=""
            width={44}
            height={44}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={(event) => (event.currentTarget.hidden = true)}
            className="size-11 shrink-0 rounded-md bg-muted object-cover"
          />
        )}
        <div className="min-w-0">
          <p className="truncate font-medium" title={product.name}>
            {product.name}
          </p>
          {product.alternativeFor ? (
            <p className="text-xs text-muted-foreground">{t.insteadOf(product.alternativeFor)}</p>
          ) : (
            product.categoryName && (
              <p className="text-xs text-muted-foreground">{product.categoryName}</p>
            )
          )}
        </div>
      </div>
      <ul className="mt-2 space-y-1">
        {variants.map((v) => {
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
                <span className={cn("text-xs", STOCK_COLOR[v.stock])}>
                  {v.stockQty !== null ? t.left(v.stockQty) : t.stock[v.stock]}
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
      {link && (
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-auto inline-flex items-center gap-1 self-start rounded-sm pt-2 text-xs font-medium underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {t.view}
          <span className="sr-only">: {product.name}</span>
          <ExternalLink className="size-3" aria-hidden />
        </a>
      )}
    </div>
  );
}

export function DeliveryCard({
  delivery,
  language = "en",
}: {
  delivery: DeliveryCardData;
  language?: CardLanguage;
}) {
  const t = CARD_TEXT[language];
  return (
    <div className="flex gap-3 rounded-lg border bg-card p-3 text-sm">
      <Truck className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
      <div className="space-y-0.5">
        <p className="font-medium">
          {language === "bn" ? delivery.districtBn : delivery.districtEn} · {delivery.zoneName}
        </p>
        <p>
          {delivery.free ? t.freeDelivery : formatMoney(delivery.chargeMinor)} ·{" "}
          {t.days(
            delivery.minDays === delivery.maxDays
              ? `${delivery.minDays}`
              : `${delivery.minDays}–${delivery.maxDays}`,
          )}{" "}
          · {delivery.cod ? t.cod : t.advance}
        </p>
        {delivery.freeAboveMinor !== null && !delivery.free && (
          <p className="text-xs text-muted-foreground">
            {t.freeFrom(formatMoney(delivery.freeAboveMinor))}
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
  language = "en",
}: {
  language?: CardLanguage;
  options: readonly { id: string; label: string }[];
  onChoice?: (index: number, label: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={CARD_TEXT[language].choose}>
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
  language = "en",
}: {
  phone: string | null;
  whatsapp: string | null;
  language?: CardLanguage;
}) {
  const t = CARD_TEXT[language];
  if (!phone && !whatsapp) return <p className="text-xs text-muted-foreground">{t.noPhone}</p>;
  return (
    <div className="flex flex-wrap gap-2">
      {phone && (
        <Button asChild size="sm" variant="outline">
          <a href={`tel:${phone.replace(/[^\d+]/g, "")}`}>
            <Phone aria-hidden /> {t.call} {phone}
          </a>
        </Button>
      )}
      {whatsapp && (
        <Button asChild size="sm" variant="outline">
          <a href={`https://wa.me/${waNumber(whatsapp)}`} target="_blank" rel="noopener noreferrer">
            <MessageCircle aria-hidden /> WhatsApp
          </a>
        </Button>
      )}
    </div>
  );
}
