import type { OfferData } from "@/core/offers/schema";
import type { BulkTier, OfferRule } from "@/core/pricing";
import { endOfDhakaDayExclusive, startOfDhakaDay } from "@/core/time/dhaka";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { assertOwned, bumpContentVersion, NotFoundError, type Tx } from "./tenant";

const offerSelect = {
  id: true,
  name: true,
  type: true,
  percentBps: true,
  tiers: true,
  bundlePriceMinor: true,
  conditions: true,
  startsAt: true,
  endsAt: true,
  isActive: true,
  items: {
    select: {
      scope: true,
      categoryId: true,
      productId: true,
      variantId: true,
      quantity: true,
      category: { select: { name: true } },
      product: { select: { name: true } },
      variant: { select: { name: true, product: { select: { name: true } } } },
    },
  },
} as const;

export async function listOffers(storeId: string) {
  return db.offer.findMany({
    where: { storeId },
    orderBy: [{ createdAt: "desc" }],
    select: offerSelect,
  });
}

export type OfferListItem = Awaited<ReturnType<typeof listOffers>>[number];

export async function getOffer(storeId: string, id: string) {
  const offer = await db.offer.findFirst({ where: { id, storeId }, select: offerSelect });
  if (!offer) throw new NotFoundError("Offer");
  return offer;
}

/** DB row → the pricing engine's input. */
export function toOfferRule(
  offer: Pick<
    OfferListItem,
    | "id"
    | "name"
    | "type"
    | "percentBps"
    | "tiers"
    | "bundlePriceMinor"
    | "conditions"
    | "startsAt"
    | "endsAt"
    | "isActive"
    | "items"
  >,
): OfferRule {
  return {
    id: offer.id,
    name: offer.name,
    type: offer.type,
    percentBps: offer.percentBps,
    tiers: (offer.tiers as BulkTier[] | null) ?? null,
    bundlePriceMinor: offer.bundlePriceMinor,
    conditions: offer.conditions,
    startsAt: offer.startsAt,
    endsAt: offer.endsAt,
    isActive: offer.isActive,
    items: offer.items.map((i) => ({
      scope: i.scope,
      categoryId: i.categoryId,
      productId: i.productId,
      variantId: i.variantId,
      quantity: i.quantity,
    })),
  };
}

/** All offers as engine rules (the engine itself decides which are valid now). */
export async function listOfferRules(storeId: string): Promise<OfferRule[]> {
  return (await listOffers(storeId)).map(toOfferRule);
}

function offerFields(data: OfferData) {
  return {
    name: data.name,
    type: data.type,
    percentBps: data.type === "PERCENT" ? data.percentBps : null,
    tiers: data.type === "BULK_TIER" ? data.tiers : Prisma.DbNull,
    bundlePriceMinor: data.type === "BUNDLE" ? data.bundlePriceMinor : null,
    conditions: data.conditions,
    startsAt: data.startsOn ? startOfDhakaDay(data.startsOn) : null,
    endsAt: data.endsOn ? endOfDhakaDayExclusive(data.endsOn) : null,
    isActive: data.isActive,
  };
}

async function checkTargets(tx: Tx, storeId: string, data: OfferData) {
  const ids = (scope: string) =>
    data.targets.filter((t) => t.scope === scope).map((t) => t.targetId!);
  await assertOwned(tx, "category", storeId, ids("CATEGORY"));
  await assertOwned(tx, "product", storeId, ids("PRODUCT"));
  await assertOwned(tx, "productVariant", storeId, ids("VARIANT"));
}

function itemRows(storeId: string, offerId: string, data: OfferData) {
  return data.targets.map((t) => ({
    storeId,
    offerId,
    scope: t.scope,
    categoryId: t.scope === "CATEGORY" ? t.targetId : null,
    productId: t.scope === "PRODUCT" ? t.targetId : null,
    variantId: t.scope === "VARIANT" ? t.targetId : null,
    quantity: data.type === "BUNDLE" ? t.quantity : 1,
  }));
}

export async function createOffer(storeId: string, data: OfferData) {
  return db.$transaction(async (tx) => {
    await checkTargets(tx, storeId, data);
    const offer = await tx.offer.create({
      data: { storeId, ...offerFields(data) },
      select: { id: true },
    });
    await tx.offerItem.createMany({ data: itemRows(storeId, offer.id, data) });
    await bumpContentVersion(tx, storeId);
    return offer;
  });
}

export async function updateOffer(storeId: string, id: string, data: OfferData) {
  await db.$transaction(async (tx) => {
    const existing = await tx.offer.findFirst({ where: { id, storeId }, select: { id: true } });
    if (!existing) throw new NotFoundError("Offer");
    await checkTargets(tx, storeId, data);
    await tx.offer.update({
      where: { id },
      data: offerFields(data),
    });
    await tx.offerItem.deleteMany({ where: { offerId: id, storeId } });
    await tx.offerItem.createMany({ data: itemRows(storeId, id, data) });
    await bumpContentVersion(tx, storeId);
  });
}

export async function setOfferActive(storeId: string, id: string, isActive: boolean) {
  await db.$transaction(async (tx) => {
    const { count } = await tx.offer.updateMany({ where: { id, storeId }, data: { isActive } });
    if (count === 0) throw new NotFoundError("Offer");
    await bumpContentVersion(tx, storeId);
  });
}

export async function deleteOffer(storeId: string, id: string) {
  await db.$transaction(async (tx) => {
    const { count } = await tx.offer.deleteMany({ where: { id, storeId } });
    if (count === 0) throw new NotFoundError("Offer");
    await bumpContentVersion(tx, storeId);
  });
}
