"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type FormEvent } from "react";
import { Layers, Loader2, Package2, Percent, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { OfferScope, OfferType } from "@/core/pricing";
import { priceCart, type BulkTier, type CartLine, type OfferRule } from "@/core/pricing";
import {
  endOfDhakaDayExclusive,
  startOfDhakaDay,
  toDhakaDateString,
  toDhakaEndDateString,
} from "@/core/time/dhaka";
import { PriceBreakdown } from "@/components/pricing/price-breakdown";
import { inputToMinor, minorToInput, MoneyInput } from "@/components/forms/money-input";
import { nativeSelectClass } from "@/components/forms/native-select";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { OfferListItem } from "@/server/repositories/offers";
import { createOfferAction, updateOfferAction } from "./actions";

type ProductOption = {
  id: string;
  name: string;
  categoryId: string | null;
  variants: { id: string; name: string; priceMinor: number }[];
};

type TargetState = { key: string; scope: OfferScope; targetId: string; quantity: string };

const TYPES: { type: OfferType; title: string; text: string; icon: typeof Percent }[] = [
  { type: "PERCENT", title: "Percent off", text: "e.g. 5% off all honey", icon: Percent },
  { type: "BULK_TIER", title: "Bulk tier", text: "e.g. 3+ → 10%, 6+ → 15%", icon: Layers },
  { type: "BUNDLE", title: "Combo bundle", text: "e.g. honey + ghee for ৳1,800", icon: Package2 },
];

let seq = 0;
const key = () => `t${++seq}`;
const pctToBps = (v: string) =>
  /^\d+(\.\d{1,2})?$/.test(v.trim()) ? Math.round(Number(v) * 100) : Number.NaN;
const bpsToPct = (bps: number | null | undefined) => (bps == null ? "" : String(bps / 100));
const toInt = (v: string) => (/^\d+$/.test(v.trim()) ? Number(v) : Number.NaN);

export function OfferForm({
  offer,
  products,
  categories,
  otherOffers,
}: {
  offer?: OfferListItem;
  products: ProductOption[];
  categories: { id: string; name: string }[];
  otherOffers: OfferRule[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [name, setName] = useState(offer?.name ?? "");
  const [type, setType] = useState<OfferType>(offer?.type ?? "BULK_TIER");
  const [percent, setPercent] = useState(bpsToPct(offer?.percentBps));
  const [tiers, setTiers] = useState<{ key: string; minQty: string; percent: string }[]>(
    (
      (offer?.tiers as BulkTier[] | null) ?? [
        { minQty: 3, percentBps: 1000 },
        { minQty: 6, percentBps: 1500 },
      ]
    ).map((t) => ({ key: key(), minQty: String(t.minQty), percent: bpsToPct(t.percentBps) })),
  );
  const [bundlePrice, setBundlePrice] = useState(minorToInput(offer?.bundlePriceMinor));
  const [conditions, setConditions] = useState(offer?.conditions ?? "");
  const [startsOn, setStartsOn] = useState(
    offer?.startsAt ? toDhakaDateString(offer.startsAt) : "",
  );
  const [endsOn, setEndsOn] = useState(offer?.endsAt ? toDhakaEndDateString(offer.endsAt) : "");
  const [isActive, setIsActive] = useState(offer?.isActive ?? true);
  const [targets, setTargets] = useState<TargetState[]>(
    offer?.items.map((i) => ({
      key: key(),
      scope: i.scope,
      targetId: i.categoryId ?? i.productId ?? i.variantId ?? "",
      quantity: String(i.quantity),
    })) ?? [
      { key: key(), scope: categories.length ? "CATEGORY" : "ALL", targetId: "", quantity: "1" },
    ],
  );

  const variantIndex = useMemo(() => {
    const map = new Map<
      string,
      { product: ProductOption; variant: ProductOption["variants"][number] }
    >();
    for (const product of products)
      for (const variant of product.variants) map.set(variant.id, { product, variant });
    return map;
  }, [products]);

  // Preview: a variant + quantity for percent/bulk; the bundle's own items for bundles.
  const firstVariant = products[0]?.variants[0]?.id ?? "";
  const [previewVariant, setPreviewVariant] = useState(firstVariant);
  const [previewQty, setPreviewQty] = useState("3");
  const [compare, setCompare] = useState(false);

  function changeType(next: OfferType) {
    setType(next);
    if (next === "BUNDLE" && targets.some((t) => t.scope !== "VARIANT")) {
      setTargets([
        { key: key(), scope: "VARIANT", targetId: "", quantity: "1" },
        { key: key(), scope: "VARIANT", targetId: "", quantity: "1" },
      ]);
    }
  }

  const payload = {
    name,
    type,
    percentBps: type === "PERCENT" ? pctToBps(percent) : null,
    tiers:
      type === "BULK_TIER"
        ? tiers.map((t) => ({ minQty: toInt(t.minQty), percentBps: pctToBps(t.percent) }))
        : [],
    bundlePriceMinor: type === "BUNDLE" ? (inputToMinor(bundlePrice) ?? Number.NaN) : null,
    conditions,
    startsOn: startsOn || null,
    endsOn: endsOn || null,
    isActive,
    targets: targets.map((t) => ({
      scope: t.scope,
      targetId: t.scope === "ALL" ? null : t.targetId || null,
      quantity: type === "BUNDLE" ? toInt(t.quantity) : 1,
    })),
  };

  // Cheap to compute (a handful of lines), so it simply runs on every render.
  const preview = (() => {
    let draft: OfferRule;
    try {
      draft = {
        id: offer?.id ?? "draft",
        name: name || "This offer",
        type,
        percentBps: payload.percentBps,
        tiers: payload.tiers.filter(
          (t) => Number.isFinite(t.minQty) && Number.isFinite(t.percentBps),
        ),
        bundlePriceMinor: Number.isFinite(payload.bundlePriceMinor)
          ? payload.bundlePriceMinor
          : null,
        conditions: conditions || null,
        startsAt: startsOn ? startOfDhakaDay(startsOn) : null,
        endsAt: endsOn ? endOfDhakaDayExclusive(endsOn) : null,
        isActive,
        items: payload.targets.map((t) => ({
          scope: t.scope,
          categoryId: t.scope === "CATEGORY" ? t.targetId : null,
          productId: t.scope === "PRODUCT" ? t.targetId : null,
          variantId: t.scope === "VARIANT" ? t.targetId : null,
          quantity: Number.isFinite(t.quantity) ? t.quantity : 1,
        })),
      };
    } catch {
      return null; // half-typed date
    }
    const line = (variantId: string, quantity: number): CartLine | null => {
      const hit = variantIndex.get(variantId);
      if (!hit || !(quantity > 0)) return null;
      return {
        item: {
          variantId,
          productId: hit.product.id,
          categoryId: hit.product.categoryId,
          label: `${hit.product.name} ${hit.variant.name}`,
          unitPriceMinor: hit.variant.priceMinor,
        },
        quantity,
      };
    };
    const lines =
      type === "BUNDLE"
        ? draft.items.map((i) => line(i.variantId ?? "", i.quantity))
        : [line(previewVariant, toInt(previewQty))];
    const cart = lines.filter((l): l is CartLine => l !== null);
    if (cart.length === 0) return null;
    const offers = compare ? [draft, ...otherOffers.filter((o) => o.id !== draft.id)] : [draft];
    return priceCart({ lines: cart, offers, now: new Date() });
  })();

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = offer
        ? await updateOfferAction(offer.id, payload)
        : await createOfferAction(payload);
      if (result.ok) {
        toast.success(offer ? "Offer saved" : "Offer created");
        router.push("/app/offers");
      } else {
        setErrors(result.fieldErrors ?? {});
        toast.error(result.error);
      }
    });
  }

  const err = (k: string) => errors[k];
  const updateTarget = (k: string, patch: Partial<TargetState>) =>
    setTargets((list) => list.map((t) => (t.key === k ? { ...t, ...patch } : t)));

  const variantSelect = (value: string, onChange: (v: string) => void, label: string) => (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(nativeSelectClass, "min-w-0 flex-1")}
    >
      <option value="">Choose a product size</option>
      {products.map((p) => (
        <optgroup key={p.id} label={p.name}>
          {p.variants.map((v) => (
            <option key={v.id} value={v.id}>
              {p.name} {v.name}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6 pb-24 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Offer type</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Offer type">
              {TYPES.map(({ type: t, title, text, icon: Icon }) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={type === t}
                  onClick={() => changeType(t)}
                  className={cn(
                    "rounded-lg border p-3 text-left transition-colors hover:bg-muted/60",
                    type === t && "border-primary bg-primary/5 ring-1 ring-primary",
                  )}
                >
                  <Icon className="mb-2 size-4 text-primary" aria-hidden />
                  <p className="text-sm font-medium">{title}</p>
                  <p className="text-xs text-muted-foreground">{text}</p>
                </button>
              ))}
            </div>
            <Field data-invalid={!!err("name") || undefined}>
              <FieldLabel htmlFor="name">Offer name</FieldLabel>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Honey bulk saver"
              />
              {err("name") && <FieldError>{err("name")}</FieldError>}
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Discount</CardTitle>
          </CardHeader>
          <CardContent>
            {type === "PERCENT" && (
              <Field data-invalid={!!err("percentBps") || undefined} className="max-w-40">
                <FieldLabel htmlFor="percent">Discount (%)</FieldLabel>
                <Input
                  id="percent"
                  value={percent}
                  onChange={(e) => setPercent(e.target.value)}
                  inputMode="decimal"
                  placeholder="5"
                />
                {err("percentBps") && <FieldError>{err("percentBps")}</FieldError>}
              </Field>
            )}
            {type === "BULK_TIER" && (
              <div className="space-y-3">
                {err("tiers") && <FieldError>{err("tiers")}</FieldError>}
                {tiers.map((t, i) => (
                  <div key={t.key} className="flex items-end gap-2">
                    <Field className="w-28">
                      <FieldLabel htmlFor={`${t.key}-qty`}>Buy at least</FieldLabel>
                      <Input
                        id={`${t.key}-qty`}
                        value={t.minQty}
                        inputMode="numeric"
                        onChange={(e) =>
                          setTiers((l) =>
                            l.map((x) => (x.key === t.key ? { ...x, minQty: e.target.value } : x)),
                          )
                        }
                      />
                    </Field>
                    <Field className="w-28">
                      <FieldLabel htmlFor={`${t.key}-pct`}>Get % off</FieldLabel>
                      <Input
                        id={`${t.key}-pct`}
                        value={t.percent}
                        inputMode="decimal"
                        onChange={(e) =>
                          setTiers((l) =>
                            l.map((x) => (x.key === t.key ? { ...x, percent: e.target.value } : x)),
                          )
                        }
                      />
                    </Field>
                    {tiers.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Remove tier ${i + 1}`}
                        onClick={() => setTiers((l) => l.filter((x) => x.key !== t.key))}
                      >
                        <Trash2 />
                      </Button>
                    )}
                    {err(`tiers.${i}`) && (
                      <FieldError className="pb-2">{err(`tiers.${i}`)}</FieldError>
                    )}
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={tiers.length >= 5}
                  onClick={() => setTiers((l) => [...l, { key: key(), minQty: "", percent: "" }])}
                >
                  <Plus aria-hidden /> Add tier
                </Button>
                <FieldDescription>
                  Quantities count across every item the offer covers.
                </FieldDescription>
              </div>
            )}
            {type === "BUNDLE" && (
              <Field data-invalid={!!err("bundlePriceMinor") || undefined} className="max-w-48">
                <FieldLabel htmlFor="bundlePrice">Bundle price (for one set)</FieldLabel>
                <MoneyInput
                  id="bundlePrice"
                  value={bundlePrice}
                  onChange={setBundlePrice}
                  placeholder="1800"
                />
                {err("bundlePriceMinor") && <FieldError>{err("bundlePriceMinor")}</FieldError>}
              </Field>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{type === "BUNDLE" ? "Bundle items" : "Applies to"}</CardTitle>
            {type === "BUNDLE" && (
              <CardDescription>The exact sizes in one set, and how many of each.</CardDescription>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            {err("targets") && <FieldError>{err("targets")}</FieldError>}
            {targets.map((t, i) => (
              <div key={t.key} className="flex flex-wrap items-center gap-2">
                {type === "BUNDLE" ? (
                  <>
                    <Input
                      aria-label={`Quantity of item ${i + 1}`}
                      value={t.quantity}
                      inputMode="numeric"
                      onChange={(e) => updateTarget(t.key, { quantity: e.target.value })}
                      className="w-16"
                    />
                    <span className="text-sm text-muted-foreground">×</span>
                    {variantSelect(
                      t.targetId,
                      (v) => updateTarget(t.key, { targetId: v }),
                      `Bundle item ${i + 1}`,
                    )}
                  </>
                ) : (
                  <>
                    <select
                      aria-label={`Scope ${i + 1}`}
                      value={t.scope}
                      onChange={(e) =>
                        updateTarget(t.key, { scope: e.target.value as OfferScope, targetId: "" })
                      }
                      className={nativeSelectClass}
                    >
                      <option value="ALL">All products</option>
                      <option value="CATEGORY">Category</option>
                      <option value="PRODUCT">Product (all sizes)</option>
                      <option value="VARIANT">One size</option>
                    </select>
                    {t.scope === "CATEGORY" && (
                      <select
                        aria-label={`Category ${i + 1}`}
                        value={t.targetId}
                        onChange={(e) => updateTarget(t.key, { targetId: e.target.value })}
                        className={cn(nativeSelectClass, "min-w-0 flex-1")}
                      >
                        <option value="">Choose a category</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    )}
                    {t.scope === "PRODUCT" && (
                      <select
                        aria-label={`Product ${i + 1}`}
                        value={t.targetId}
                        onChange={(e) => updateTarget(t.key, { targetId: e.target.value })}
                        className={cn(nativeSelectClass, "min-w-0 flex-1")}
                      >
                        <option value="">Choose a product</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    )}
                    {t.scope === "VARIANT" &&
                      variantSelect(
                        t.targetId,
                        (v) => updateTarget(t.key, { targetId: v }),
                        `Size ${i + 1}`,
                      )}
                  </>
                )}
                {targets.length > (type === "BUNDLE" ? 2 : 1) && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove row ${i + 1}`}
                    onClick={() => setTargets((l) => l.filter((x) => x.key !== t.key))}
                  >
                    <Trash2 />
                  </Button>
                )}
                {err(`targets.${i}.targetId`) && (
                  <FieldError className="basis-full">{err(`targets.${i}.targetId`)}</FieldError>
                )}
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={targets.length >= 20}
              onClick={() =>
                setTargets((l) => [
                  ...l,
                  {
                    key: key(),
                    scope: type === "BUNDLE" ? "VARIANT" : "PRODUCT",
                    targetId: "",
                    quantity: "1",
                  },
                ])
              }
            >
              <Plus aria-hidden /> {type === "BUNDLE" ? "Add item" : "Add another"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Schedule and conditions</CardTitle>
            <CardDescription>
              Dates are in Bangladesh time. The offer runs through the whole end day.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field>
                  <FieldLabel htmlFor="startsOn">Starts</FieldLabel>
                  <Input
                    id="startsOn"
                    type="date"
                    value={startsOn}
                    onChange={(e) => setStartsOn(e.target.value)}
                  />
                </Field>
                <Field data-invalid={!!err("endsOn") || undefined}>
                  <FieldLabel htmlFor="endsOn">Ends</FieldLabel>
                  <Input
                    id="endsOn"
                    type="date"
                    value={endsOn}
                    onChange={(e) => setEndsOn(e.target.value)}
                  />
                  {err("endsOn") && <FieldError>{err("endsOn")}</FieldError>}
                </Field>
                <Field orientation="horizontal" className="self-end pb-1.5">
                  <Switch id="isActive" checked={isActive} onCheckedChange={setIsActive} />
                  <FieldLabel htmlFor="isActive">Active</FieldLabel>
                </Field>
              </div>
              <Field>
                <FieldLabel htmlFor="conditions">
                  Conditions shown to customers (optional)
                </FieldLabel>
                <Input
                  id="conditions"
                  value={conditions}
                  onChange={(e) => setConditions(e.target.value)}
                  maxLength={300}
                  placeholder="e.g. Valid for cash on delivery orders"
                />
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>
      </div>

      <aside className="space-y-3 lg:sticky lg:top-20 lg:self-start">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Live preview</CardTitle>
            <CardDescription>Calculated by the same engine the assistant uses.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {products.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                <Link
                  href="/app/products/new"
                  className="text-link underline-offset-4 hover:underline"
                >
                  Add a product
                </Link>{" "}
                to preview prices.
              </p>
            ) : (
              <>
                {type !== "BUNDLE" && (
                  <div className="flex gap-2">
                    <Input
                      aria-label="Preview quantity"
                      value={previewQty}
                      onChange={(e) => setPreviewQty(e.target.value)}
                      inputMode="numeric"
                      className="w-16"
                    />
                    {variantSelect(previewVariant, setPreviewVariant, "Preview product")}
                  </div>
                )}
                {preview ? (
                  <PriceBreakdown quote={preview} showDecisions />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {type === "BUNDLE"
                      ? "Choose the bundle items to see the price."
                      : "Choose a product and quantity."}
                  </p>
                )}
                {otherOffers.filter((o) => o.id !== offer?.id).length > 0 && (
                  <Field orientation="horizontal">
                    <Switch id="compare" checked={compare} onCheckedChange={setCompare} />
                    <FieldLabel htmlFor="compare" className="text-xs font-normal">
                      Compare with my other offers
                    </FieldLabel>
                  </Field>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </aside>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 backdrop-blur md:left-(--sidebar-width)">
        <div className="mx-auto flex max-w-6xl items-center justify-end gap-2 px-4 py-3 sm:px-6">
          <Button asChild variant="ghost">
            <Link href="/app/offers">Cancel</Link>
          </Button>
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="animate-spin" aria-hidden />}
            {offer ? "Save offer" : "Create offer"}
          </Button>
        </div>
      </div>
    </form>
  );
}
