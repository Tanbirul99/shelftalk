import { CheckCircle2, Info, XCircle } from "lucide-react";
import { CARD_TEXT, type CardLanguage } from "@/components/chat/card-text";
import type { CartQuote } from "@/core/pricing";
import { formatMoney } from "@/core/money/format";
import { cn } from "@/lib/utils";

/**
 * The price card customers see. The same component is used in the offer preview,
 * the playground and the widget, so owners see exactly what customers see.
 */
export function PriceBreakdown({
  quote,
  showDecisions = false,
  language = "en",
  className,
}: {
  language?: CardLanguage;
  quote: CartQuote;
  showDecisions?: boolean;
  className?: string;
}) {
  const t = CARD_TEXT[language];
  return (
    <div className={cn("space-y-3 text-sm", className)}>
      <dl className="space-y-1.5">
        {quote.lines.map((line, i) => (
          <div key={i} className="flex items-baseline justify-between gap-4">
            <dt className={cn(line.kind !== "item" && "text-success")}>
              {line.kind === "item" ? (
                <>
                  {line.quantity} × {line.label}{" "}
                  <span className="text-muted-foreground tabular-nums">
                    @ {formatMoney(line.unitPriceMinor)}
                  </span>
                </>
              ) : (
                line.label
              )}
            </dt>
            <dd className={cn("shrink-0 tabular-nums", line.kind !== "item" && "text-success")}>
              {line.kind === "item"
                ? formatMoney(line.amountMinor)
                : formatMoney(-line.amountMinor)}
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex items-baseline justify-between border-t pt-2 font-semibold">
        <span>{t.total}</span>
        <span className="text-base tabular-nums">{formatMoney(quote.totalMinor)}</span>
      </div>
      {quote.discountMinor > 0 && (
        <p className="text-xs text-success">{t.youSave(formatMoney(quote.discountMinor))}</p>
      )}
      {quote.conditions.length > 0 && (
        <ul className="space-y-1 text-xs text-muted-foreground">
          {quote.conditions.map((c) => (
            <li key={c} className="flex gap-1.5">
              <Info className="mt-0.5 size-3 shrink-0" aria-hidden />
              {c}
            </li>
          ))}
        </ul>
      )}
      {showDecisions && quote.decisions.length > 0 && (
        <div className="space-y-1.5 border-t pt-3">
          <p className="text-xs font-medium text-muted-foreground">Offers considered</p>
          <ul className="space-y-1.5">
            {quote.decisions.map((d) => (
              <li key={d.offerId} className="flex gap-2 text-xs">
                {d.applied ? (
                  <CheckCircle2
                    className="mt-0.5 size-3.5 shrink-0 text-success"
                    aria-label="Applied"
                  />
                ) : (
                  <XCircle
                    className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
                    aria-label="Not applied"
                  />
                )}
                <span>
                  <span className="font-medium">{d.name}</span>
                  <span className="text-muted-foreground">: {d.reason}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
