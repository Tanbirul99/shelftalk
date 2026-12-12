import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { categorySchema, productSchema } from "@/core/catalog/schema";
import { zoneSchema } from "@/core/delivery/schema";
import { faqSchema } from "@/core/knowledge/schema";
import { offerSchema } from "@/core/offers/schema";

/**
 * Multi-tenancy guarantees, tested against a real PostgreSQL database:
 * store A can never read, change or link to store B's data through the repositories.
 * Skipped when DATABASE_URL isn't set; CI runs it against a Postgres service.
 */
const hasDb = !!process.env.DATABASE_URL;

describe.skipIf(!hasDb)("tenant isolation", async () => {
  const { db } = await import("@/server/db");
  const categories = await import("@/server/repositories/categories");
  const products = await import("@/server/repositories/products");
  const offers = await import("@/server/repositories/offers");
  const zones = await import("@/server/repositories/delivery-zones");
  const knowledge = await import("@/server/repositories/knowledge");
  const { NotFoundError, RuleError } = await import("@/server/repositories/tenant");

  const run = randomUUID().slice(0, 8);
  const userIds = [`it-a-${run}`, `it-b-${run}`];
  let storeA = "";
  let storeB = "";
  let productB = "";
  let variantB = "";
  let categoryB = "";

  const product = (sku: string, extra: Partial<Parameters<typeof productSchema.parse>[0]> = {}) =>
    productSchema.parse({
      name: "Mustard Flower Honey",
      categoryId: null,
      aliases: ["modhu"],
      tags: [],
      featured: false,
      status: "ACTIVE",
      alternativeIds: [],
      variants: [
        {
          name: "500 g",
          sku,
          sizeValue: 500,
          sizeUnit: "G",
          priceMinor: 52000,
          compareAtMinor: null,
          stockQty: 10,
          trackStock: true,
          lowStockAt: 3,
          isDefault: true,
        },
      ],
      ...extra,
    });

  beforeAll(async () => {
    for (const [i, id] of userIds.entries()) {
      await db.user.create({ data: { id, name: `Isolation ${i}`, email: `${id}@shelftalk.test` } });
    }
    storeA = (
      await db.store.create({
        data: { ownerId: userIds[0]!, name: "Store A", publicKey: `pk_itA${run}` },
      })
    ).id;
    storeB = (
      await db.store.create({
        data: { ownerId: userIds[1]!, name: "Store B", publicKey: `pk_itB${run}` },
      })
    ).id;

    categoryB = (
      await categories.createCategory(storeB, categorySchema.parse({ name: "Honey" }).name)
    ).id;
    productB = (
      await products.createProduct(storeB, product("HONEY-500", { categoryId: categoryB }))
    ).id;
    variantB = (await products.getProduct(storeB, productB)).variants[0]!.id;
  });

  afterAll(async () => {
    // Deleting the users cascades to their stores and everything in them.
    await db.user.deleteMany({ where: { id: { in: userIds } } });
  });

  it("lists only the store's own products and categories", async () => {
    expect(await products.listProducts(storeA)).toEqual([]);
    expect(await categories.listCategories(storeA)).toEqual([]);
    expect(await products.listProducts(storeB)).toHaveLength(1);
  });

  it("can't read another store's product by id", async () => {
    await expect(products.getProduct(storeA, productB)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("can't update, inline-edit, archive or delete another store's product", async () => {
    await expect(products.updateProduct(storeA, productB, product("X-1"))).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(
      products.updateVariantInline(storeA, variantB, { priceMinor: 1 }),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(products.setProductStatus(storeA, productB, "ARCHIVED")).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(products.deleteProduct(storeA, productB)).rejects.toBeInstanceOf(NotFoundError);
    const untouched = await products.getProduct(storeB, productB);
    expect(untouched.status).toBe("ACTIVE");
    expect(untouched.variants[0]?.priceMinor).toBe(52000);
  });

  it("can't link another store's category or product to its own product", async () => {
    await expect(
      products.createProduct(storeA, product("A-1", { categoryId: categoryB })),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      products.createProduct(storeA, product("A-2", { alternativeIds: [productB] })),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("allows the same SKU in different stores but not twice in one store", async () => {
    const own = await products.createProduct(storeA, product("HONEY-500"));
    expect(own.id).toBeTruthy();
    await expect(products.createProduct(storeA, product("HONEY-500"))).rejects.toBeInstanceOf(
      RuleError,
    );
  });

  it("can't create an offer targeting another store's category, product or variant", async () => {
    const base = {
      name: "Steal",
      type: "PERCENT",
      percentBps: 1000,
      tiers: [],
      bundlePriceMinor: null,
      conditions: "",
      startsOn: null,
      endsOn: null,
      isActive: true,
    };
    for (const [scope, targetId] of [
      ["CATEGORY", categoryB],
      ["PRODUCT", productB],
      ["VARIANT", variantB],
    ] as const) {
      const data = offerSchema.parse({ ...base, targets: [{ scope, targetId, quantity: 1 }] });
      await expect(offers.createOffer(storeA, data)).rejects.toBeInstanceOf(NotFoundError);
    }
    expect(await offers.listOffers(storeA)).toEqual([]);
  });

  it("can't touch another store's offers, zones or knowledge entries", async () => {
    const offerB = await offers.createOffer(
      storeB,
      offerSchema.parse({
        name: "Bulk",
        type: "BULK_TIER",
        percentBps: null,
        tiers: [{ minQty: 3, percentBps: 1000 }],
        bundlePriceMinor: null,
        conditions: "",
        startsOn: null,
        endsOn: null,
        isActive: true,
        targets: [{ scope: "CATEGORY", targetId: categoryB, quantity: 1 }],
      }),
    );
    await expect(offers.getOffer(storeA, offerB.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(offers.setOfferActive(storeA, offerB.id, false)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(offers.deleteOffer(storeA, offerB.id)).rejects.toBeInstanceOf(NotFoundError);

    const zoneData = zoneSchema.parse({
      name: "Inside Dhaka",
      districts: ["dhaka"],
      chargeMinor: 7000,
      freeAboveMinor: null,
      minDays: 1,
      maxDays: 2,
      cod: true,
      isDefault: false,
    });
    const zoneB = await zones.createZone(storeB, zoneData);
    await expect(zones.updateZone(storeA, zoneB.id, zoneData)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(zones.deleteZone(storeA, zoneB.id)).rejects.toBeInstanceOf(NotFoundError);
    // Districts are unique per store, not globally: store A may also deliver to Dhaka.
    await expect(zones.createZone(storeA, zoneData)).resolves.toBeTruthy();

    const faqB = await knowledge.createFaq(
      storeB,
      faqSchema.parse({
        title: "Do you deliver?",
        content: "Yes",
        altQuestions: [],
        published: true,
      }),
    );
    await expect(knowledge.setKnowledgePublished(storeA, faqB.id, false)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(knowledge.deleteKnowledge(storeA, faqB.id)).rejects.toBeInstanceOf(NotFoundError);
    expect((await knowledge.listKnowledge(storeA)).faqs).toEqual([]);
  });

  it("rejects a district that is already in another zone of the same store", async () => {
    const data = zoneSchema.parse({
      name: "City",
      districts: ["dhaka"],
      chargeMinor: 5000,
      freeAboveMinor: null,
      minDays: 1,
      maxDays: 1,
      cod: true,
      isDefault: false,
    });
    await expect(zones.createZone(storeB, data)).rejects.toThrow(/Dhaka already in "Inside Dhaka"/);
  });

  it("bumps the content version on every change", async () => {
    const before = (await db.store.findUniqueOrThrow({ where: { id: storeB } })).contentVersion;
    await products.updateVariantInline(storeB, variantB, { stockQty: 0 });
    const after = (await db.store.findUniqueOrThrow({ where: { id: storeB } })).contentVersion;
    expect(after).toBe(before + 1);
  });
});
