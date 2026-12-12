import { stockState } from "@/core/catalog/schema";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const STYLES = {
  IN_STOCK: { label: "In stock", className: "bg-success/10 text-success" },
  LOW_STOCK: { label: "Low stock", className: "bg-warning/15 text-warning" },
  OUT_OF_STOCK: { label: "Out of stock", className: "bg-destructive/10 text-destructive" },
  NOT_TRACKED: { label: "Not tracked", className: "bg-muted text-muted-foreground" },
} as const;

export function StockBadge({
  variant,
  className,
}: {
  variant: { trackStock: boolean; stockQty: number; lowStockAt: number };
  className?: string;
}) {
  const style = STYLES[stockState(variant)];
  return (
    <Badge variant="secondary" className={cn("border-transparent", style.className, className)}>
      {style.label}
    </Badge>
  );
}
