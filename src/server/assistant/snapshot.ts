import "server-only";
import { buildAssistantIndex, type AssistantIndex } from "@/core/engine";
import type { StoreSnapshot } from "@/core/snapshot";
import { db } from "@/server/db";
import { listOffers, toOfferRule } from "@/server/repositories/offers";

/**
 * Loads what the assistant may know about a store: ACTIVE products, active offers,
 * delivery zones and *published* knowledge. Everything is filtered by storeId.
 */
export async function loadStoreSnapshot(storeId: string): Promise<StoreSnapshot> {
  const [store, categories, products, offers, zones, knowledge] = await Promise.all([
    db.store.findUniqueOrThrow({
      where: { id: storeId },
      select: {
        id: true,
        name: true,
        phone: true,
        whatsapp: true,
        currency: true,
        contentVersion: true,
      },
    }),
    db.category.findMany({
      where: { storeId },
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true },
    }),
    db.product.findMany({
      where: { storeId, status: "ACTIVE" },
      orderBy: [{ featured: "desc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        categoryId: true,
        brand: true,
        description: true,
        ingredients: true,
        shelfLife: true,
        imageUrl: true,
        productUrl: true,
        aliases: true,
        tags: true,
        featured: true,
        variants: {
          orderBy: { sortOrder: "asc" },
          select: {
            id: true,
            name: true,
            sizeValue: true,
            sizeUnit: true,
            priceMinor: true,
            compareAtMinor: true,
            stockQty: true,
            trackStock: true,
            lowStockAt: true,
            isDefault: true,
          },
        },
        alternatives: { select: { alternativeId: true } },
      },
    }),
    listOffers(storeId),
    db.deliveryZone.findMany({
      where: { storeId },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        name: true,
        districts: true,
        chargeMinor: true,
        freeAboveMinor: true,
        minDays: true,
        maxDays: true,
        cod: true,
        isDefault: true,
      },
    }),
    db.knowledgeEntry.findMany({
      where: { storeId, published: true },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        kind: true,
        policyType: true,
        title: true,
        content: true,
        altQuestions: true,
      },
    }),
  ]);

  const activeIds = new Set(products.map((p) => p.id));
  return {
    store: {
      id: store.id,
      name: store.name,
      phone: store.phone,
      whatsapp: store.whatsapp,
      currency: store.currency,
    },
    version: store.contentVersion,
    categories,
    products: products.map(({ alternatives, ...p }) => ({
      ...p,
      aliases: p.aliases.map((a) => a.toLowerCase()),
      // Draft/archived alternatives are not suggested.
      alternativeIds: alternatives.map((a) => a.alternativeId).filter((id) => activeIds.has(id)),
    })),
    offers: offers.filter((o) => o.isActive).map(toOfferRule),
    zones,
    faqs: knowledge
      .filter((k) => k.kind === "FAQ")
      .map(({ id, title, content, altQuestions }) => ({ id, title, content, altQuestions })),
    policies: knowledge
      .filter((k) => k.kind === "POLICY" && k.policyType)
      .map(({ id, policyType, title, content }) => ({
        id,
        policyType: policyType!,
        title,
        content,
      })),
  };
}

type Cached = { version: number; snapshot: StoreSnapshot; index: AssistantIndex };

/** Per-process cache; an entry is rebuilt when the store's contentVersion changes. */
const cache = new Map<string, Cached>();
const MAX_STORES = 200;

export async function getAssistantData(storeId: string): Promise<Cached> {
  const current = await db.store.findUniqueOrThrow({
    where: { id: storeId },
    select: { contentVersion: true },
  });
  const hit = cache.get(storeId);
  if (hit && hit.version === current.contentVersion) return hit;

  const snapshot = await loadStoreSnapshot(storeId);
  const entry = { version: snapshot.version, snapshot, index: buildAssistantIndex(snapshot) };
  cache.delete(storeId);
  if (cache.size >= MAX_STORES) cache.delete(cache.keys().next().value!);
  cache.set(storeId, entry);
  return entry;
}
