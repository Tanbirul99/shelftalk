/**
 * Builds the two demo stores (Deshi Pantry, Green Leaf Organics) and their owner accounts.
 * Run with `npm run db:seed`. Safe to re-run: each seed store's content is replaced,
 * and IDs are deterministic so demo links and tests stay stable.
 * Other stores and users are never touched.
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";
import { productSchema } from "@/core/catalog/schema";
import { zoneSchema } from "@/core/delivery/schema";
import { faqSchema, policySchema } from "@/core/knowledge/schema";
import { toMinor } from "@/core/money/format";
import { offerSchema } from "@/core/offers/schema";
import { endOfDhakaDayExclusive, startOfDhakaDay, toDhakaDateString } from "@/core/time/dhaka";
import { Prisma, PrismaClient } from "@/generated/prisma/client";
import { SEED_STORES, type StoreSpec } from "./seed/data";

type SeedAccount = { key: string; name: string; email: string; password: string; store: string };

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const accounts: SeedAccount[] = JSON.parse(
  readFileSync("tests/fixtures/test-accounts.json", "utf8"),
).seed;

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 12);

function makeId(...parts: string[]): string {
  const id = parts.join("-");
  if (id.length > 40) throw new Error(`Seed id too long (max 40): ${id}`);
  return id;
}

function publicKey(): string {
  const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  return `pk_${[...randomBytes(24)].map((b) => alphabet[b % 62]).join("")}`;
}

function dhakaDate(daysFromToday: number): string {
  return toDhakaDateString(new Date(Date.now() + daysFromToday * 86_400_000));
}

/** Creates or updates the owner (user + email/password account) and their store. */
async function upsertOwner(spec: StoreSpec, account: SeedAccount) {
  const password = await hashPassword(account.password);
  const user =
    (await db.user.findUnique({ where: { email: account.email } })) ??
    (await db.user.create({
      data: {
        id: makeId("seed", "user", spec.key),
        name: account.name,
        email: account.email,
        emailVerified: true,
      },
    }));

  const credential = await db.account.findFirst({
    where: { userId: user.id, providerId: "credential" },
  });
  if (credential) await db.account.update({ where: { id: credential.id }, data: { password } });
  else
    await db.account.create({
      data: {
        id: makeId("seed", "acct", spec.key),
        accountId: user.id,
        providerId: "credential",
        userId: user.id,
        password,
      },
    });

  const existing = await db.store.findUnique({ where: { ownerId: user.id } });
  if (existing) {
    return db.store.update({
      where: { id: existing.id },
      data: { name: spec.name, phone: spec.phone },
    });
  }
  return db.store.create({
    data: {
      id: makeId("seed", "store", spec.key),
      ownerId: user.id,
      name: spec.name,
      phone: spec.phone,
      publicKey: publicKey(),
    },
  });
}

/** Validates everything with the app's own schemas, then replaces the store's content in one transaction. */
async function seedContent(storeId: string, spec: StoreSpec) {
  const p = spec.prefix;
  const categoryId = (key: string) => makeId(p, "cat", key);
  const productId = (key: string) => makeId(p, "prod", key);
  const variantId = (productKey: string, name: string) => makeId(p, "var", productKey, slug(name));

  const products = spec.products.map((ps, index) => {
    const data = productSchema.parse({
      name: ps.name,
      brand: ps.brand ?? null,
      categoryId: categoryId(ps.category),
      description: ps.description ?? null,
      ingredients: ps.ingredients ?? null,
      shelfLife: ps.shelfLife ?? null,
      imageUrl: null,
      productUrl: null,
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
    });
    return { id: productId(ps.key), index, data };
  });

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
      startsOn: os.startsInDays !== undefined ? dhakaDate(os.startsInDays) : null,
      endsOn: os.endsInDays !== undefined ? dhakaDate(os.endsInDays) : null,
      isActive: os.isActive ?? true,
      targets: os.targets.map((t) => ({
        scope: t.scope,
        targetId: resolveTarget(t.scope, t.target),
        quantity: t.quantity ?? 1,
      })),
    }),
  }));

  const zones = spec.zones.map((z) => zoneSchema.parse(z));
  const faqs = spec.faqs.map((f) =>
    faqSchema.parse({ title: f.title, content: f.content, altQuestions: f.alt, published: true }),
  );
  const policies = spec.policies.map((pol) =>
    policySchema.parse({
      policyType: pol.type,
      title: pol.title,
      content: pol.content,
      published: true,
    }),
  );

  await db.$transaction(
    async (tx) => {
      // Clear this store's content (cascades remove variants, offer items and alternatives).
      await tx.offer.deleteMany({ where: { storeId } });
      await tx.product.deleteMany({ where: { storeId } });
      await tx.category.deleteMany({ where: { storeId } });
      await tx.deliveryZone.deleteMany({ where: { storeId } });
      await tx.knowledgeEntry.deleteMany({ where: { storeId } });

      await tx.category.createMany({
        data: spec.categories.map((c, i) => ({
          id: categoryId(c.key),
          storeId,
          name: c.name,
          sortOrder: i,
        })),
      });

      for (const { id, data } of products) {
        const { variants, alternativeIds: _alternatives, ...fields } = data;
        void _alternatives;
        await tx.product.create({
          data: {
            ...fields,
            id,
            storeId,
            variants: {
              create: variants.map(({ id: vid, ...v }, i) => ({
                ...v,
                id: vid!,
                storeId,
                sortOrder: i,
              })),
            },
          },
        });
      }
      await tx.productAlternative.createMany({
        data: products.flatMap(({ id, data }) =>
          data.alternativeIds.map((alternativeId) => ({
            storeId,
            productId: id,
            alternativeId,
          })),
        ),
      });

      for (const { id, data } of offers) {
        await tx.offer.create({
          data: {
            id,
            storeId,
            name: data.name,
            type: data.type,
            percentBps: data.percentBps,
            tiers: data.type === "BULK_TIER" ? data.tiers : Prisma.DbNull,
            bundlePriceMinor: data.bundlePriceMinor,
            conditions: data.conditions,
            startsAt: data.startsOn ? startOfDhakaDay(data.startsOn) : null,
            endsAt: data.endsOn ? endOfDhakaDayExclusive(data.endsOn) : null,
            isActive: data.isActive,
            items: {
              create: data.targets.map((t) => ({
                storeId,
                scope: t.scope,
                categoryId: t.scope === "CATEGORY" ? t.targetId : null,
                productId: t.scope === "PRODUCT" ? t.targetId : null,
                variantId: t.scope === "VARIANT" ? t.targetId : null,
                quantity: t.quantity,
              })),
            },
          },
        });
      }

      await tx.deliveryZone.createMany({
        data: zones.map((z, i) => ({
          ...z,
          id: makeId(p, "zone", String(i + 1)),
          storeId,
          sortOrder: i,
        })),
      });
      await tx.knowledgeEntry.createMany({
        data: [
          ...faqs.map((f, i) => ({
            ...f,
            id: makeId(p, "faq", String(i + 1)),
            storeId,
            kind: "FAQ" as const,
          })),
          ...policies.map((pol) => ({
            ...pol,
            id: makeId(p, "policy", pol.policyType.toLowerCase()),
            storeId,
            kind: "POLICY" as const,
          })),
        ],
      });
      await tx.store.update({ where: { id: storeId }, data: { contentVersion: { increment: 1 } } });
    },
    { timeout: 60_000 },
  );

  return {
    categories: spec.categories.length,
    products: products.length,
    variants: products.reduce((n, x) => n + x.data.variants.length, 0),
    offers: offers.length,
    zones: zones.length,
    faqs: faqs.length,
    policies: policies.length,
  };
}

async function main() {
  for (const spec of SEED_STORES) {
    const account = accounts.find((a) => a.key === spec.key);
    if (!account)
      throw new Error(`No seed account for "${spec.key}" in tests/fixtures/test-accounts.json`);
    const store = await upsertOwner(spec, account);
    const counts = await seedContent(store.id, spec);
    console.log(`✔ ${spec.name} (${account.email}):`, counts);
  }
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
