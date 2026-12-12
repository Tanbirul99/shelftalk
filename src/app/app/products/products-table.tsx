"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useState, useTransition } from "react";
import { ChevronRight, MoreHorizontal, Star } from "lucide-react";
import { toast } from "sonner";
import { stockState, type ProductStatus } from "@/core/catalog/schema";
import { formatMoney } from "@/core/money/format";
import { ConfirmDelete } from "@/components/dashboard/confirm-delete";
import { StockBadge } from "@/components/dashboard/stock-badge";
import { inputToMinor, minorToInput } from "@/components/forms/money-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { ProductListItem } from "@/server/repositories/products";
import { deleteProductAction, setProductStatusAction, updateVariantInlineAction } from "./actions";

const STATUS_STYLE: Record<ProductStatus, string> = {
  ACTIVE: "bg-success/10 text-success",
  DRAFT: "bg-muted text-muted-foreground",
  ARCHIVED: "bg-muted text-muted-foreground line-through",
};

function priceRange(variants: ProductListItem["variants"]) {
  const prices = variants.map((v) => v.priceMinor);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max ? formatMoney(min) : `${formatMoney(min)} – ${formatMoney(max)}`;
}

/** The variant that best describes the product's stock: the worst state wins. */
function worstStock(variants: ProductListItem["variants"]) {
  const rank = { OUT_OF_STOCK: 0, LOW_STOCK: 1, IN_STOCK: 2, NOT_TRACKED: 3 } as const;
  return [...variants].sort((a, b) => rank[stockState(a)] - rank[stockState(b)])[0]!;
}

export function ProductsTable({ products }: { products: ProductListItem[] }) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="overflow-hidden rounded-xl border">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/50">
            <TableHead className="w-10" />
            <TableHead>Product</TableHead>
            <TableHead className="hidden md:table-cell">Category</TableHead>
            <TableHead>Price</TableHead>
            <TableHead className="hidden sm:table-cell">Stock</TableHead>
            <TableHead className="hidden lg:table-cell">Status</TableHead>
            <TableHead className="w-10">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {products.map((product) => {
            const open = expanded.has(product.id);
            return (
              <Fragment key={product.id}>
                <TableRow className={cn(product.status === "ARCHIVED" && "opacity-60")}>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => toggle(product.id)}
                      aria-expanded={open}
                      aria-label={`${open ? "Hide" : "Show"} sizes of ${product.name}`}
                    >
                      <ChevronRight className={cn("transition-transform", open && "rotate-90")} />
                    </Button>
                  </TableCell>
                  <TableCell>
                    <Link
                      href={`/app/products/${product.id}`}
                      className="font-medium hover:underline"
                    >
                      {product.name}
                    </Link>
                    {product.featured && (
                      <Star
                        className="ml-1 inline size-3.5 fill-offer text-offer"
                        aria-label="Featured"
                      />
                    )}
                    <p className="text-xs text-muted-foreground">
                      {[
                        product.brand,
                        `${product.variants.length} size${product.variants.length === 1 ? "" : "s"}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">
                    {product.category?.name ?? "—"}
                  </TableCell>
                  <TableCell className="tabular-nums">{priceRange(product.variants)}</TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <StockBadge variant={worstStock(product.variants)} />
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <Badge
                      variant="secondary"
                      className={cn("border-transparent capitalize", STATUS_STYLE[product.status])}
                    >
                      {product.status.toLowerCase()}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <ProductActions id={product.id} name={product.name} status={product.status} />
                  </TableCell>
                </TableRow>
                {open &&
                  product.variants.map((variant) => (
                    <TableRow key={variant.id} className="bg-muted/30 hover:bg-muted/40">
                      <TableCell />
                      <TableCell className="pl-6">
                        <span className="text-sm">{variant.name}</span>
                        {variant.isDefault && (
                          <span className="ml-2 text-xs text-muted-foreground">default</span>
                        )}
                        <p className="font-mono text-xs text-muted-foreground">{variant.sku}</p>
                      </TableCell>
                      <TableCell className="hidden md:table-cell" />
                      <TableCell>
                        <InlineEdit
                          label={`Price of ${product.name} ${variant.name}`}
                          initial={minorToInput(variant.priceMinor)}
                          prefix="৳"
                          parse={(v) => {
                            const minor = inputToMinor(v);
                            return minor === null || Number.isNaN(minor) ? null : minor;
                          }}
                          save={(priceMinor) =>
                            updateVariantInlineAction(variant.id, { priceMinor })
                          }
                        />
                      </TableCell>
                      <TableCell className="hidden sm:table-cell" colSpan={2}>
                        <div className="flex items-center gap-2">
                          <InlineEdit
                            label={`Stock of ${product.name} ${variant.name}`}
                            initial={String(variant.stockQty)}
                            disabled={!variant.trackStock}
                            parse={(v) => (/^\d+$/.test(v.trim()) ? Number(v) : null)}
                            save={(stockQty) => updateVariantInlineAction(variant.id, { stockQty })}
                          />
                          <StockBadge variant={variant} />
                        </div>
                      </TableCell>
                      <TableCell />
                    </TableRow>
                  ))}
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

/** Number input that saves on blur or Enter; reverts and shows the error on failure. */
function InlineEdit({
  label,
  initial,
  prefix,
  disabled,
  parse,
  save,
}: {
  label: string;
  initial: string;
  prefix?: string;
  disabled?: boolean;
  parse: (value: string) => number | null;
  save: (value: number) => Promise<{ ok: true } | { ok: false; error: string }>;
}) {
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [pending, startTransition] = useTransition();
  const [invalid, setInvalid] = useState(false);

  function commit() {
    if (value === saved) return;
    const parsed = parse(value);
    if (parsed === null) {
      setInvalid(true);
      toast.error("Enter a valid number");
      return;
    }
    setInvalid(false);
    startTransition(async () => {
      const result = await save(parsed);
      if (result.ok) {
        setSaved(value);
        toast.success("Saved");
      } else {
        setValue(saved);
        toast.error(result.error);
      }
    });
  }

  return (
    <div className="relative w-28">
      {prefix && (
        <span className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-xs text-muted-foreground">
          {prefix}
        </span>
      )}
      <Input
        aria-label={label}
        value={value}
        disabled={disabled || pending}
        aria-invalid={invalid || undefined}
        inputMode="decimal"
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            setValue(saved);
            setInvalid(false);
          }
        }}
        className={cn("h-7 tabular-nums", prefix && "pl-5")}
      />
    </div>
  );
}

function ProductActions({ id, name, status }: { id: string; name: string; status: ProductStatus }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const setStatus = (next: ProductStatus) =>
    startTransition(async () => {
      const result = await setProductStatusAction(id, next);
      if (result.ok) toast.success(`Marked as ${next.toLowerCase()}`);
      else toast.error(result.error);
    });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${name}`}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => router.push(`/app/products/${id}`)}>
          Edit
        </DropdownMenuItem>
        {status !== "ACTIVE" && (
          <DropdownMenuItem onSelect={() => setStatus("ACTIVE")}>Mark active</DropdownMenuItem>
        )}
        {status !== "DRAFT" && (
          <DropdownMenuItem onSelect={() => setStatus("DRAFT")}>Move to draft</DropdownMenuItem>
        )}
        {status !== "ARCHIVED" && (
          <DropdownMenuItem onSelect={() => setStatus("ARCHIVED")}>Archive</DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <ConfirmDelete
          trigger={
            <DropdownMenuItem variant="destructive" onSelect={(e) => e.preventDefault()}>
              Delete
            </DropdownMenuItem>
          }
          title={`Delete ${name}?`}
          description="This removes the product, all its sizes and any offers that target them. Archive it instead if you might sell it again."
          onConfirm={() => deleteProductAction(id)}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
