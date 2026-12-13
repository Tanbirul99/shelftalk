/**
 * Turns the readable seed specs into validated rows with deterministic IDs.
 * No database access: `prisma/seed.ts` writes these rows, and the eval and tests
 * build an in-memory StoreSnapshot from them.
 */
import { productSchema, type ProductData } from "@/core/catalog/schema";
import { zoneSchema, type ZoneData } from "@/core/delivery/schema";
import { faqSchema, policySchema, type FaqData, type PolicyData } from "@/core/knowledge/schema";
import { toMinor } from "@/core/money/format";
import { offerSchema, type OfferData } from "@/core/offers/schema";
import type { OfferRule } from "@/core/pricing";
import type { StoreSnapshot } from "@/core/snapshot";
import { endOfDhakaDayExclusive, startOfDhakaDay, toDhakaDateString } from "@/core/time/dhaka";
import type { StoreSpec } from "./data";

export type SeedContent = {
  categories: { id: string; name: string; sortOrder: number }[];
  products: { id: string; data: ProductData }[];
  offers: { id: string; data: OfferData }[];
  zones: { id: string; data: ZoneData }[];
  faqs: { id: string; data: FaqData }[];
  policies: { id: string; data: PolicyData }[];
};

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 12);

export function makeId(...parts: string[]): string {
  const id = parts.join("-");
  if (id.length > 40) throw new Error(`Seed id too long (max 40): ${id}`);
  return id;
}

function dhakaDate(now: Date, daysFromToday: number): string {
  return toDhakaDateString(new Date(now.getTime() + daysFromToday * 86_400_000));
}

/**
 * Validates every row with the same Zod schemas as the dashboard. Offer dates are relative to
 * `now`. With `siteUrl`, products get pictures and links to the demo shop on that address.
 */
export function buildSeedContent(spec: StoreSpec, now: Date, siteUrl?: string): SeedContent {
  const p = spec.prefix;
  const categoryId = (key: string) => makeId(p, "cat", key);
  const productId = (key: string) => makeId(p, "prod", key);
  const variantId = (productKey: string, name: string) => makeId(p, "var", productKey, slug(name));

  const products = spec.products.map((ps) => ({
    id: productId(ps.key),
    data: productSchema.parse({
      name: ps.name,
      brand: ps.brand ?? null,
      categoryId: categoryId(ps.category),
      description: ps.description ?? null,
      ingredients: ps.ingredients ?? null,
      shelfLife: ps.shelfLife ?? null,
      imageUrl: siteUrl ? `${siteUrl}/demo-images/${ps.category}.svg` : null,
      productUrl: siteUrl ? `${siteUrl}/demo#${productId(ps.key)}` : null,
      aliases: ps.aliases ?? [],
      tags: ps.tags ?? [],
      featured: ps.featured ?? false,
      status: ps.status ?? "ACTIVE",
      alternativeIds: (ps.alternatives ?? []).map(productId),
      variants: ps.variants.map(([name, sizeValue, sizeUnit, price, stock, compareAt], i) => ({
        id: variantId(ps.key, name),
        name,
        sku: `${p}-${ps.key}-${slug(name)}`.toUpperCase(),
        sizeValue,
        sizeUnit,
        priceMinor: toMinor(price),
        compareAtMinor: compareAt ? toMinor(compareAt) : null,
        stockQty: stock,
        trackStock: true,
        lowStockAt: 5,
        isDefault: i === (ps.defaultVariant ?? 0),
      })),
    }),
  }));

  const resolveTarget = (scope: string, target?: string): string | null => {
    if (scope === "ALL") return null;
    if (!target) throw new Error(`Offer target missing for scope ${scope}`);
    if (scope === "CATEGORY") return categoryId(target);
    if (scope === "PRODUCT") return productId(target);
    const [productKey, variantName] = target.split("/");
    return variantId(productKey!, variantName!);
  };

  const offers = spec.offers.map((os) => ({
    id: makeId(p, "offer", os.key),
    data: offerSchema.parse({
      name: os.name,
      type: os.type,
      percentBps: os.percent !== undefined ? Math.round(os.percent * 100) : null,
      tiers: (os.tiers ?? []).map(([minQty, percent]) => ({
        minQty,
        percentBps: Math.round(percent * 100),
      })),
      bundlePriceMinor: os.bundlePriceTaka !== undefined ? toMinor(os.bundlePriceTaka) : null,
      conditions: os.conditions ?? "",
      startsOn: os.startsInDays !== undefined ? dhakaDate(now, os.startsInDays) : null,
      endsOn: os.endsInDays !== undefined ? dhakaDate(now, os.endsInDays) : null,
      isActive: os.isActive ?? true,
      targets: os.targets.map((t) => ({
        scope: t.scope,
        targetId: resolveTarget(t.scope, t.target),
        quantity: t.quantity ?? 1,
      })),
    }),
  }));

  return {
    categories: spec.categories.map((c, i) => ({
      id: categoryId(c.key),
      name: c.name,
      sortOrder: i,
    })),
    products,
    offers,
    zones: spec.zones.map((z, i) => ({
      id: makeId(p, "zone", String(i + 1)),
      data: zoneSchema.parse(z),
    })),
    faqs: spec.faqs.map((f, i) => ({
      id: makeId(p, "faq", String(i + 1)),
      data: faqSchema.parse({
        title: f.title,
        content: f.content,
        altQuestions: f.alt,
        published: true,
      }),
    })),
    policies: spec.policies.map((pol) => ({
      id: makeId(p, "policy", pol.type.toLowerCase()),
      data: policySchema.parse({
        policyType: pol.type,
        title: pol.title,
        content: pol.content,
        published: true,
      }),
    })),
  };
}

export function offerRule(id: string, data: OfferData): OfferRule {
  return {
    id,
    name: data.name,
    type: data.type,
    percentBps: data.percentBps,
    tiers: data.type === "BULK_TIER" ? data.tiers : null,
    bundlePriceMinor: data.bundlePriceMinor,
    conditions: data.conditions,
    startsAt: data.startsOn ? startOfDhakaDay(data.startsOn) : null,
    endsAt: data.endsOn ? endOfDhakaDayExclusive(data.endsOn) : null,
    isActive: data.isActive,
    items: data.targets.map((t) => ({
      scope: t.scope,
      categoryId: t.scope === "CATEGORY" ? t.targetId : null,
      productId: t.scope === "PRODUCT" ? t.targetId : null,
      variantId: t.scope === "VARIANT" ? t.targetId : null,
      quantity: t.quantity,
    })),
  };
}

/** The assistant's view of a seed store, built in memory (used by the eval and tests). */
export function seedSnapshot(spec: StoreSpec, now: Date): StoreSnapshot {
  const content = buildSeedContent(spec, now);
  return {
    store: {
      id: `seed-store-${spec.key}`,
      name: spec.name,
      phone: spec.phone,
      whatsapp: spec.whatsapp,
      currency: "BDT",
    },
    version: 1,
    categories: content.categories.map(({ id, name }) => ({ id, name })),
    products: content.products
      .filter(({ data }) => data.status === "ACTIVE")
      .map(({ id, data }) => ({
        id,
        name: data.name,
        categoryId: data.categoryId,
        brand: data.brand,
        description: data.description,
        ingredients: data.ingredients,
        shelfLife: data.shelfLife,
        imageUrl: data.imageUrl,
        productUrl: data.productUrl,
        aliases: data.aliases.map((a) => a.toLowerCase()),
        tags: data.tags,
        featured: data.featured,
        alternativeIds: data.alternativeIds,
        variants: data.variants.map(({ sku: _sku, id: variantId, ...v }) => {
          void _sku;
          return { ...v, id: variantId! };
        }),
      })),
    offers: content.offers
      .filter(({ data }) => data.isActive)
      .map(({ id, data }) => offerRule(id, data)),
    zones: content.zones.map(({ id, data }) => ({ id, ...data })),
    faqs: content.faqs.map(({ id, data }) => ({
      id,
      title: data.title,
      content: data.content,
      altQuestions: data.altQuestions,
    })),
    policies: content.policies.map(({ id, data }) => ({
      id,
      policyType: data.policyType,
      title: data.title,
      content: data.content,
    })),
  };
}
