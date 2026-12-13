import type { ProductData, ProductStatus } from "@/core/catalog/schema";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import {
  assertOwned,
  bumpContentVersion,
  isUniqueViolation,
  NotFoundError,
  RuleError,
} from "./tenant";

const variantSelect = {
  id: true,
  name: true,
  sku: true,
  sizeValue: true,
  sizeUnit: true,
  priceMinor: true,
  compareAtMinor: true,
  stockQty: true,
  trackStock: true,
  lowStockAt: true,
  isDefault: true,
} as const;

export type ProductListFilter = {
  q?: string;
  categoryId?: string | "none";
  status?: ProductStatus;
};

export async function listProducts(storeId: string, filter: ProductListFilter = {}) {
  const where: Prisma.ProductWhereInput = { storeId };
  if (filter.status) where.status = filter.status;
  if (filter.categoryId === "none") where.categoryId = null;
  else if (filter.categoryId) where.categoryId = filter.categoryId;
  const q = filter.q?.trim();
  if (q) {
    // Prisma can only match whole array elements, so find partial alias matches
    // ("মধু" inside "কালোজিরা মধু") with a parameterised query.
    const pattern = `%${q.replace(/[\\%_]/g, (c) => "\\" + c)}%`; // escape LIKE wildcards
    const aliasHits = await db.$queryRaw<{ id: string }[]>`
      SELECT p."id" FROM "product" p
      WHERE p."storeId" = ${storeId}
        AND EXISTS (SELECT 1 FROM unnest(p."aliases") AS a WHERE a ILIKE ${pattern})`;
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { brand: { contains: q, mode: "insensitive" } },
      { id: { in: aliasHits.map((h) => h.id) } },
      { variants: { some: { sku: { contains: q, mode: "insensitive" } } } },
    ];
  }
  return db.product.findMany({
    where,
    orderBy: [{ status: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      brand: true,
      status: true,
      featured: true,
      imageUrl: true,
      category: { select: { id: true, name: true } },
      variants: { select: variantSelect, orderBy: [{ sortOrder: "asc" }] },
    },
  });
}

export type ProductListItem = Awaited<ReturnType<typeof listProducts>>[number];

export async function getProduct(storeId: string, id: string) {
  const product = await db.product.findFirst({
    where: { id, storeId },
    select: {
      id: true,
      name: true,
      brand: true,
      categoryId: true,
      description: true,
      ingredients: true,
      shelfLife: true,
      imageUrl: true,
      productUrl: true,
      aliases: true,
      tags: true,
      featured: true,
      status: true,
      variants: { select: variantSelect, orderBy: [{ sortOrder: "asc" }] },
      alternatives: { select: { alternativeId: true } },
    },
  });
  if (!product) throw new NotFoundError("Product");
  const { alternatives, ...rest } = product;
  return { ...rest, alternativeIds: alternatives.map((a) => a.alternativeId) };
}

export type ProductDetail = Awaited<ReturnType<typeof getProduct>>;

/** Light list for pickers (alternatives, offer targets, bundle items). */
export async function listProductOptions(storeId: string) {
  return db.product.findMany({
    where: { storeId, status: { not: "ARCHIVED" } },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      categoryId: true,
      variants: {
        select: { id: true, name: true, priceMinor: true },
        orderBy: [{ sortOrder: "asc" }],
      },
    },
  });
}

function productFields(data: ProductData) {
  return {
    name: data.name,
    brand: data.brand,
    categoryId: data.categoryId,
    description: data.description,
    ingredients: data.ingredients,
    shelfLife: data.shelfLife,
    imageUrl: data.imageUrl,
    productUrl: data.productUrl,
    aliases: data.aliases.map((a) => a.toLowerCase()),
    tags: data.tags.map((t) => t.toLowerCase()),
    featured: data.featured,
    status: data.status,
  };
}

function variantFields(v: ProductData["variants"][number], index: number) {
  return {
    name: v.name,
    sku: v.sku,
    sizeValue: v.sizeValue,
    sizeUnit: v.sizeUnit,
    priceMinor: v.priceMinor,
    compareAtMinor: v.compareAtMinor,
    stockQty: v.stockQty,
    trackStock: v.trackStock,
    lowStockAt: v.lowStockAt,
    isDefault: v.isDefault,
    sortOrder: index,
  };
}

async function withSkuCheck<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    if (isUniqueViolation(error))
      throw new RuleError("A SKU is already used by another product in your store", "variants");
    throw error;
  }
}

async function checkReferences(
  tx: Prisma.TransactionClient,
  storeId: string,
  data: ProductData,
  selfId?: string,
) {
  if (data.categoryId) await assertOwned(tx, "category", storeId, [data.categoryId]);
  if (selfId && data.alternativeIds.includes(selfId)) {
    throw new RuleError("A product can't be its own alternative", "alternativeIds");
  }
  await assertOwned(tx, "product", storeId, data.alternativeIds);
}

export async function createProduct(storeId: string, data: ProductData) {
  return withSkuCheck(() =>
    db.$transaction(async (tx) => {
      await checkReferences(tx, storeId, data);
      const product = await tx.product.create({
        data: {
          storeId,
          ...productFields(data),
          variants: { create: data.variants.map((v, i) => ({ storeId, ...variantFields(v, i) })) },
          alternatives: {
            create: data.alternativeIds.map((alternativeId) => ({ storeId, alternativeId })),
          },
        },
        select: { id: true },
      });
      await bumpContentVersion(tx, storeId);
      return product;
    }),
  );
}

/**
 * Replaces the product's fields, variants and alternatives.
 * Variants keep their IDs when sent back (so offers on them survive); missing ones are deleted.
 */
export async function updateProduct(storeId: string, id: string, data: ProductData) {
  await withSkuCheck(() =>
    db.$transaction(async (tx) => {
      const existing = await tx.product.findFirst({
        where: { id, storeId },
        select: { variants: { select: { id: true } } },
      });
      if (!existing) throw new NotFoundError("Product");
      await checkReferences(tx, storeId, data, id);

      const existingIds = new Set(existing.variants.map((v) => v.id));
      const keptIds = data.variants.flatMap((v) => (v.id && existingIds.has(v.id) ? [v.id] : []));
      if (data.variants.some((v) => v.id && !existingIds.has(v.id)))
        throw new NotFoundError("Product size");

      await tx.productVariant.deleteMany({
        where: { productId: id, storeId, id: { notIn: keptIds } },
      });
      // Clear defaults and park SKUs on temporary values first, so swapping a default or
      // two SKUs between variants doesn't trip the unique indexes mid-update.
      await tx.productVariant.updateMany({
        where: { productId: id, storeId },
        data: { isDefault: false },
      });
      for (const [index, v] of data.variants.entries()) {
        if (v.id && existingIds.has(v.id)) {
          await tx.productVariant.update({
            where: { id: v.id },
            data: { ...variantFields(v, index), sku: `tmp~${v.id}` },
          });
        }
      }
      for (const [index, v] of data.variants.entries()) {
        if (v.id && existingIds.has(v.id)) {
          await tx.productVariant.update({ where: { id: v.id }, data: { sku: v.sku } });
        } else {
          await tx.productVariant.create({
            data: { storeId, productId: id, ...variantFields(v, index) },
          });
        }
      }

      await tx.productAlternative.deleteMany({ where: { productId: id, storeId } });
      if (data.alternativeIds.length) {
        await tx.productAlternative.createMany({
          data: data.alternativeIds.map((alternativeId) => ({
            storeId,
            productId: id,
            alternativeId,
          })),
        });
      }
      await tx.product.update({ where: { id }, data: productFields(data) });
      await bumpContentVersion(tx, storeId);
    }),
  );
}

/** Inline edit from the products table: price and/or stock of one variant. */
export async function updateVariantInline(
  storeId: string,
  variantId: string,
  patch: { priceMinor?: number; stockQty?: number },
) {
  return db.$transaction(async (tx) => {
    const variant = await tx.productVariant.findFirst({
      where: { id: variantId, storeId },
      select: { compareAtMinor: true },
    });
    if (!variant) throw new NotFoundError("Product size");
    if (
      patch.priceMinor !== undefined &&
      variant.compareAtMinor !== null &&
      patch.priceMinor >= variant.compareAtMinor
    ) {
      throw new RuleError("Price must stay below the compare-at price", "priceMinor");
    }
    const updated = await tx.productVariant.update({
      where: { id: variantId },
      data: patch,
      select: { id: true, priceMinor: true, stockQty: true },
    });
    await bumpContentVersion(tx, storeId);
    return updated;
  });
}

export async function setProductStatus(storeId: string, id: string, status: ProductStatus) {
  await db.$transaction(async (tx) => {
    const { count } = await tx.product.updateMany({ where: { id, storeId }, data: { status } });
    if (count === 0) throw new NotFoundError("Product");
    await bumpContentVersion(tx, storeId);
  });
}

export async function deleteProduct(storeId: string, id: string) {
  await db.$transaction(async (tx) => {
    const { count } = await tx.product.deleteMany({ where: { id, storeId } });
    if (count === 0) throw new NotFoundError("Product");
    await bumpContentVersion(tx, storeId);
  });
}

/** Counts for the overview checklist. */
export async function countStoreContent(storeId: string) {
  const [products, zones, faqs, policies, testChats, store] = await Promise.all([
    db.product.count({ where: { storeId } }),
    db.deliveryZone.count({ where: { storeId } }),
    db.knowledgeEntry.count({ where: { storeId, kind: "FAQ" } }),
    db.knowledgeEntry.count({ where: { storeId, kind: "POLICY" } }),
    db.conversation.count({ where: { storeId, isTest: true } }),
    db.store.findUniqueOrThrow({ where: { id: storeId }, select: { allowedDomains: true } }),
  ]);
  return { products, zones, faqs, policies, testChats, websites: store.allowedDomains.length };
}
