"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type FormEvent } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { SIZE_UNITS, type ProductStatus, type SizeUnit } from "@/core/catalog/schema";
import { formatMoney } from "@/core/money/format";
import { StockBadge } from "@/components/dashboard/stock-badge";
import { inputToMinor, minorToInput, MoneyInput } from "@/components/forms/money-input";
import { nativeSelectClass } from "@/components/forms/native-select";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { ProductDetail } from "@/server/repositories/products";
import { createProductAction, updateProductAction } from "./actions";

type VariantState = {
  key: string;
  id?: string;
  name: string;
  sku: string;
  sizeValue: string;
  sizeUnit: SizeUnit | "";
  price: string;
  compareAt: string;
  stockQty: string;
  trackStock: boolean;
  lowStockAt: string;
  isDefault: boolean;
};

let keySeq = 0;
const newKey = () => `v${++keySeq}`;

function emptyVariant(isDefault: boolean): VariantState {
  return {
    key: newKey(),
    name: "",
    sku: "",
    sizeValue: "",
    sizeUnit: "",
    price: "",
    compareAt: "",
    stockQty: "0",
    trackStock: true,
    lowStockAt: "5",
    isDefault,
  };
}

const splitList = (value: string) =>
  value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
const toInt = (value: string) => (/^\d+$/.test(value.trim()) ? Number(value) : Number.NaN);

export function ProductForm({
  product,
  categories,
  productOptions,
}: {
  product?: ProductDetail;
  categories: { id: string; name: string }[];
  productOptions: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [name, setName] = useState(product?.name ?? "");
  const [brand, setBrand] = useState(product?.brand ?? "");
  const [categoryId, setCategoryId] = useState(product?.categoryId ?? "");
  const [status, setStatus] = useState<ProductStatus>(product?.status ?? "ACTIVE");
  const [featured, setFeatured] = useState(product?.featured ?? false);
  const [description, setDescription] = useState(product?.description ?? "");
  const [ingredients, setIngredients] = useState(product?.ingredients ?? "");
  const [shelfLife, setShelfLife] = useState(product?.shelfLife ?? "");
  const [imageUrl, setImageUrl] = useState(product?.imageUrl ?? "");
  const [productUrl, setProductUrl] = useState(product?.productUrl ?? "");
  const [aliases, setAliases] = useState(product?.aliases.join(", ") ?? "");
  const [tags, setTags] = useState(product?.tags.join(", ") ?? "");
  const [alternativeIds, setAlternativeIds] = useState<string[]>(product?.alternativeIds ?? []);
  const [altFilter, setAltFilter] = useState("");
  const [variants, setVariants] = useState<VariantState[]>(
    product?.variants.map((v) => ({
      key: newKey(),
      id: v.id,
      name: v.name,
      sku: v.sku,
      sizeValue: v.sizeValue === null ? "" : String(v.sizeValue),
      sizeUnit: v.sizeUnit ?? "",
      price: minorToInput(v.priceMinor),
      compareAt: minorToInput(v.compareAtMinor),
      stockQty: String(v.stockQty),
      trackStock: v.trackStock,
      lowStockAt: String(v.lowStockAt),
      isDefault: v.isDefault,
    })) ?? [emptyVariant(true)],
  );

  const updateVariant = (key: string, patch: Partial<VariantState>) =>
    setVariants((list) =>
      list.map((v) => {
        if (patch.isDefault) return v.key === key ? { ...v, ...patch } : { ...v, isDefault: false };
        return v.key === key ? { ...v, ...patch } : v;
      }),
    );
  const removeVariant = (key: string) =>
    setVariants((list) => {
      const next = list.filter((v) => v.key !== key);
      if (next.length && !next.some((v) => v.isDefault)) next[0] = { ...next[0]!, isDefault: true };
      return next;
    });

  const others = useMemo(
    () =>
      productOptions.filter(
        (p) => p.id !== product?.id && p.name.toLowerCase().includes(altFilter.toLowerCase()),
      ),
    [productOptions, product?.id, altFilter],
  );
  const defaultVariant = variants.find((v) => v.isDefault) ?? variants[0];

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const payload = {
      name,
      brand,
      categoryId: categoryId || null,
      description,
      ingredients,
      shelfLife,
      imageUrl,
      productUrl,
      aliases: splitList(aliases),
      tags: splitList(tags),
      featured,
      status,
      alternativeIds,
      variants: variants.map((v) => ({
        id: v.id,
        name: v.name,
        sku: v.sku,
        sizeValue: v.sizeValue.trim() === "" ? null : Number(v.sizeValue),
        sizeUnit: v.sizeUnit || null,
        priceMinor: inputToMinor(v.price) ?? Number.NaN,
        compareAtMinor: inputToMinor(v.compareAt),
        stockQty: toInt(v.stockQty),
        trackStock: v.trackStock,
        lowStockAt: toInt(v.lowStockAt),
        isDefault: v.isDefault,
      })),
    };
    startTransition(async () => {
      const result = product
        ? await updateProductAction(product.id, payload)
        : await createProductAction(payload);
      if (result.ok) {
        toast.success(product ? "Product saved" : "Product created");
        setErrors({});
        router.push("/app/products");
      } else {
        setErrors(result.fieldErrors ?? {});
        toast.error(result.error);
      }
    });
  }

  const err = (key: string) => errors[key];
  const variantErr = (i: number, field: string) => errors[`variants.${i}.${field}`];

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6 pb-24 lg:grid-cols-[1fr_280px]">
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Basics</CardTitle>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <Field data-invalid={!!err("name") || undefined}>
                <FieldLabel htmlFor="name">Product name</FieldLabel>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Mustard Flower Honey"
                  aria-invalid={!!err("name") || undefined}
                />
                {err("name") && <FieldError>{err("name")}</FieldError>}
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="brand">Brand (optional)</FieldLabel>
                  <Input id="brand" value={brand} onChange={(e) => setBrand(e.target.value)} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="category">Category</FieldLabel>
                  <select
                    id="category"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className={nativeSelectClass}
                  >
                    <option value="">Uncategorised</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  {categories.length === 0 && (
                    <FieldDescription>
                      <Link
                        href="/app/products?tab=categories"
                        className="text-link underline-offset-4 hover:underline"
                      >
                        Create categories
                      </Link>{" "}
                      to group products.
                    </FieldDescription>
                  )}
                </Field>
              </div>
              <div className="flex flex-wrap items-center gap-6">
                <Field orientation="horizontal" className="w-auto">
                  <FieldLabel htmlFor="status">Status</FieldLabel>
                  <select
                    id="status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ProductStatus)}
                    className={nativeSelectClass}
                  >
                    <option value="ACTIVE">Active (the assistant can mention it)</option>
                    <option value="DRAFT">Draft (hidden from the assistant)</option>
                    <option value="ARCHIVED">Archived</option>
                  </select>
                </Field>
                <Field orientation="horizontal" className="w-auto">
                  <Switch id="featured" checked={featured} onCheckedChange={setFeatured} />
                  <FieldLabel htmlFor="featured">Featured (recommended first)</FieldLabel>
                </Field>
              </div>
            </FieldGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Sizes and prices</CardTitle>
            <CardDescription>
              Each size has its own SKU, price and stock. The default size is used when a customer
              doesn&apos;t say which one.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {err("variants") && <FieldError>{err("variants")}</FieldError>}
            {variants.map((v, i) => (
              <fieldset key={v.key} className="space-y-3 rounded-lg border p-4">
                <legend className="sr-only">Size {i + 1}</legend>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field data-invalid={!!variantErr(i, "name") || undefined}>
                    <FieldLabel htmlFor={`${v.key}-name`}>Size / name</FieldLabel>
                    <Input
                      id={`${v.key}-name`}
                      value={v.name}
                      onChange={(e) => updateVariant(v.key, { name: e.target.value })}
                      placeholder="500 g"
                    />
                    {variantErr(i, "name") && <FieldError>{variantErr(i, "name")}</FieldError>}
                  </Field>
                  <Field data-invalid={!!variantErr(i, "sku") || undefined}>
                    <FieldLabel htmlFor={`${v.key}-sku`}>SKU</FieldLabel>
                    <Input
                      id={`${v.key}-sku`}
                      value={v.sku}
                      onChange={(e) => updateVariant(v.key, { sku: e.target.value })}
                      placeholder="HONEY-MF-500"
                      className="font-mono"
                    />
                    {variantErr(i, "sku") && <FieldError>{variantErr(i, "sku")}</FieldError>}
                  </Field>
                  <Field data-invalid={!!variantErr(i, "sizeUnit") || undefined}>
                    <FieldLabel htmlFor={`${v.key}-size`}>Size for matching (optional)</FieldLabel>
                    <div className="flex gap-2">
                      <Input
                        id={`${v.key}-size`}
                        value={v.sizeValue}
                        onChange={(e) => updateVariant(v.key, { sizeValue: e.target.value })}
                        inputMode="decimal"
                        placeholder="500"
                      />
                      <select
                        aria-label="Unit"
                        value={v.sizeUnit}
                        onChange={(e) =>
                          updateVariant(v.key, { sizeUnit: e.target.value as SizeUnit | "" })
                        }
                        className={nativeSelectClass}
                      >
                        <option value="">—</option>
                        {SIZE_UNITS.map((u) => (
                          <option key={u} value={u}>
                            {u.toLowerCase()}
                          </option>
                        ))}
                      </select>
                    </div>
                    {variantErr(i, "sizeUnit") && (
                      <FieldError>{variantErr(i, "sizeUnit")}</FieldError>
                    )}
                  </Field>
                </div>
                <div className="grid gap-3 sm:grid-cols-4">
                  <Field data-invalid={!!variantErr(i, "priceMinor") || undefined}>
                    <FieldLabel htmlFor={`${v.key}-price`}>Price</FieldLabel>
                    <MoneyInput
                      id={`${v.key}-price`}
                      value={v.price}
                      onChange={(price) => updateVariant(v.key, { price })}
                      placeholder="520"
                    />
                    {variantErr(i, "priceMinor") && <FieldError>Enter a valid price</FieldError>}
                  </Field>
                  <Field data-invalid={!!variantErr(i, "compareAtMinor") || undefined}>
                    <FieldLabel htmlFor={`${v.key}-compare`}>Compare-at</FieldLabel>
                    <MoneyInput
                      id={`${v.key}-compare`}
                      value={v.compareAt}
                      onChange={(compareAt) => updateVariant(v.key, { compareAt })}
                      placeholder="Optional"
                    />
                    {variantErr(i, "compareAtMinor") && (
                      <FieldError>{variantErr(i, "compareAtMinor")}</FieldError>
                    )}
                  </Field>
                  <Field data-invalid={!!variantErr(i, "stockQty") || undefined}>
                    <FieldLabel htmlFor={`${v.key}-stock`}>Stock</FieldLabel>
                    <Input
                      id={`${v.key}-stock`}
                      value={v.stockQty}
                      onChange={(e) => updateVariant(v.key, { stockQty: e.target.value })}
                      inputMode="numeric"
                      disabled={!v.trackStock}
                    />
                    {variantErr(i, "stockQty") && <FieldError>Enter a whole number</FieldError>}
                  </Field>
                  <Field data-invalid={!!variantErr(i, "lowStockAt") || undefined}>
                    <FieldLabel htmlFor={`${v.key}-low`}>Low-stock alert at</FieldLabel>
                    <Input
                      id={`${v.key}-low`}
                      value={v.lowStockAt}
                      onChange={(e) => updateVariant(v.key, { lowStockAt: e.target.value })}
                      inputMode="numeric"
                      disabled={!v.trackStock}
                    />
                  </Field>
                </div>
                <div className="flex flex-wrap items-center gap-6">
                  <Field orientation="horizontal" className="w-auto">
                    <Switch
                      id={`${v.key}-track`}
                      checked={v.trackStock}
                      onCheckedChange={(trackStock) => updateVariant(v.key, { trackStock })}
                    />
                    <FieldLabel htmlFor={`${v.key}-track`}>Track stock</FieldLabel>
                  </Field>
                  <Field orientation="horizontal" className="w-auto">
                    <input
                      type="radio"
                      id={`${v.key}-default`}
                      name="defaultVariant"
                      checked={v.isDefault}
                      onChange={() => updateVariant(v.key, { isDefault: true })}
                      className="accent-primary"
                    />
                    <FieldLabel htmlFor={`${v.key}-default`}>Default size</FieldLabel>
                  </Field>
                  {variants.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="ml-auto text-destructive"
                      onClick={() => removeVariant(v.key)}
                    >
                      <Trash2 aria-hidden /> Remove size
                    </Button>
                  )}
                </div>
              </fieldset>
            ))}
            <Button
              type="button"
              variant="outline"
              onClick={() => setVariants((list) => [...list, emptyVariant(false)])}
              disabled={variants.length >= 30}
            >
              <Plus aria-hidden /> Add size
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Matching</CardTitle>
            <CardDescription>
              Words customers use for this product, in English, Bangla or Banglish. Separate with
              commas.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <Field data-invalid={!!err("aliases") || undefined}>
                <FieldLabel htmlFor="aliases">Aliases</FieldLabel>
                <Input
                  id="aliases"
                  value={aliases}
                  onChange={(e) => setAliases(e.target.value)}
                  placeholder="modhu, মধু, sorisha modhu"
                />
                {err("aliases") && <FieldError>{err("aliases")}</FieldError>}
              </Field>
              <Field data-invalid={!!err("tags") || undefined}>
                <FieldLabel htmlFor="tags">Tags</FieldLabel>
                <Input
                  id="tags"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="raw, organic, gift"
                />
                <FieldDescription>
                  Used for recommendations, e.g. &quot;something organic under ৳1,000&quot;.
                </FieldDescription>
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
            <CardDescription>
              The assistant quotes these when customers ask about the product.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="description">Description</FieldLabel>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="ingredients">Ingredients</FieldLabel>
                  <Textarea
                    id="ingredients"
                    value={ingredients}
                    onChange={(e) => setIngredients(e.target.value)}
                    rows={2}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="shelfLife">Shelf life</FieldLabel>
                  <Input
                    id="shelfLife"
                    value={shelfLife}
                    onChange={(e) => setShelfLife(e.target.value)}
                    placeholder="18 months"
                  />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field data-invalid={!!err("imageUrl") || undefined}>
                  <FieldLabel htmlFor="imageUrl">Image URL</FieldLabel>
                  <Input
                    id="imageUrl"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://"
                  />
                  {err("imageUrl") && <FieldError>{err("imageUrl")}</FieldError>}
                </Field>
                <Field data-invalid={!!err("productUrl") || undefined}>
                  <FieldLabel htmlFor="productUrl">Product page URL</FieldLabel>
                  <Input
                    id="productUrl"
                    value={productUrl}
                    onChange={(e) => setProductUrl(e.target.value)}
                    placeholder="https://"
                  />
                  {err("productUrl") && <FieldError>{err("productUrl")}</FieldError>}
                </Field>
              </div>
            </FieldGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Alternatives</CardTitle>
            <CardDescription>Suggested when this product is out of stock. Up to 5.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {err("alternativeIds") && <FieldError>{err("alternativeIds")}</FieldError>}
            {productOptions.length <= (product ? 1 : 0) ? (
              <p className="text-sm text-muted-foreground">
                Add more products to pick alternatives.
              </p>
            ) : (
              <>
                <Input
                  value={altFilter}
                  onChange={(e) => setAltFilter(e.target.value)}
                  placeholder="Filter products"
                  aria-label="Filter alternatives"
                />
                <ul className="max-h-56 space-y-1 overflow-y-auto rounded-lg border p-2">
                  {others.map((p) => {
                    const checked = alternativeIds.includes(p.id);
                    return (
                      <li key={p.id}>
                        <label className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
                          <Checkbox
                            checked={checked}
                            disabled={!checked && alternativeIds.length >= 5}
                            onCheckedChange={(on) =>
                              setAlternativeIds((ids) =>
                                on ? [...ids, p.id] : ids.filter((id) => id !== p.id),
                              )
                            }
                          />
                          {p.name}
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <aside className="space-y-2 lg:sticky lg:top-20 lg:self-start">
        <p className="text-xs font-medium text-muted-foreground">How the assistant shows it</p>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="font-medium">{name || "Product name"}</p>
          {brand && <p className="text-xs text-muted-foreground">{brand}</p>}
          {defaultVariant && (
            <div className="mt-3 flex items-center justify-between gap-2">
              <div>
                <p className="text-sm">{defaultVariant.name || "Size"}</p>
                <p className="font-semibold tabular-nums">
                  {(() => {
                    const price = inputToMinor(defaultVariant.price);
                    const compare = inputToMinor(defaultVariant.compareAt);
                    if (price === null || Number.isNaN(price)) return "৳—";
                    return (
                      <>
                        {formatMoney(price)}
                        {compare !== null && !Number.isNaN(compare) && compare > price && (
                          <span className="ml-1.5 text-xs font-normal text-muted-foreground line-through">
                            {formatMoney(compare)}
                          </span>
                        )}
                      </>
                    );
                  })()}
                </p>
              </div>
              <StockBadge
                variant={{
                  trackStock: defaultVariant.trackStock,
                  stockQty: toInt(defaultVariant.stockQty) || 0,
                  lowStockAt: toInt(defaultVariant.lowStockAt) || 0,
                }}
              />
            </div>
          )}
          {variants.length > 1 && (
            <p className="mt-2 text-xs text-muted-foreground">
              Also:{" "}
              {variants
                .filter((v) => !v.isDefault)
                .map((v) => v.name || "—")
                .join(", ")}
            </p>
          )}
        </div>
        {status !== "ACTIVE" && (
          <p className="text-xs text-warning">Not active: the assistant won&apos;t mention it.</p>
        )}
      </aside>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 backdrop-blur md:left-(--sidebar-width)">
        <div className="mx-auto flex max-w-6xl items-center justify-end gap-2 px-4 py-3 sm:px-6">
          <Button asChild variant="ghost">
            <Link href="/app/products">Cancel</Link>
          </Button>
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="animate-spin" aria-hidden />}
            {product ? "Save changes" : "Create product"}
          </Button>
        </div>
      </div>
    </form>
  );
}
