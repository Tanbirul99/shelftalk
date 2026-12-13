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
import { Prisma, PrismaClient } from "@/generated/prisma/client";
import { statusAfter } from "@/server/repositories/conversations";
import { buildSeedContent, makeId, offerRule } from "./seed/build";
import { buildSeedConversations, SEED_VISITOR } from "./seed/conversations";
import { SEED_STORES, type StoreSpec } from "./seed/data";

type SeedAccount = { key: string; name: string; email: string; password: string; store: string };

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const accounts: SeedAccount[] = JSON.parse(
  readFileSync("tests/fixtures/test-accounts.json", "utf8"),
).seed;

function publicKey(): string {
  const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  return `pk_${[...randomBytes(24)].map((b) => alphabet[b % 62]).join("")}`;
}

/**
 * The passwords in the fixture file are public, so they are only used on this computer (and CI).
 * A hosted demo gets random ones that nobody knows: its dashboard opens without a password.
 */
const isLocalDatabase = ["localhost", "127.0.0.1", "[::1]"].includes(
  new URL(process.env.DATABASE_URL ?? "").hostname,
);
const passwordFor = (account: SeedAccount) =>
  isLocalDatabase ? account.password : randomBytes(32).toString("base64url");

/** Creates or updates the owner (user + email/password account) and their store. */
async function upsertOwner(spec: StoreSpec, account: SeedAccount) {
  const password = await hashPassword(passwordFor(account));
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

  const storeData = {
    name: spec.name,
    phone: spec.phone,
    whatsapp: spec.whatsapp,
    widgetSettings: spec.widgetSettings ?? {},
  };
  const existing = await db.store.findUnique({ where: { ownerId: user.id } });
  if (existing) return db.store.update({ where: { id: existing.id }, data: storeData });
  return db.store.create({
    data: {
      id: makeId("seed", "store", spec.key),
      ownerId: user.id,
      ...storeData,
      publicKey: publicKey(),
    },
  });
}

/** Replaces the store's content in one transaction (rows are validated by the builder). */
async function seedContent(storeId: string, spec: StoreSpec) {
  const siteUrl = new URL(process.env.APP_URL || "http://localhost:3000").origin;
  const content = buildSeedContent(spec, new Date(), spec.hasDemoSite ? siteUrl : undefined);

  await db.$transaction(
    async (tx) => {
      // Clear this store's content (cascades remove variants, offer items and alternatives).
      await tx.offer.deleteMany({ where: { storeId } });
      await tx.product.deleteMany({ where: { storeId } });
      await tx.category.deleteMany({ where: { storeId } });
      await tx.deliveryZone.deleteMany({ where: { storeId } });
      await tx.knowledgeEntry.deleteMany({ where: { storeId } });

      await tx.category.createMany({ data: content.categories.map((c) => ({ ...c, storeId })) });

      for (const { id, data } of content.products) {
        const { variants, alternativeIds: _alternatives, ...fields } = data;
        void _alternatives;
        await tx.product.create({
          data: {
            ...fields,
            aliases: fields.aliases.map((a) => a.toLowerCase()),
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
        data: content.products.flatMap(({ id, data }) =>
          data.alternativeIds.map((alternativeId) => ({ storeId, productId: id, alternativeId })),
        ),
      });

      for (const { id, data } of content.offers) {
        const rule = offerRule(id, data);
        await tx.offer.create({
          data: {
            id,
            storeId,
            name: rule.name,
            type: rule.type,
            percentBps: rule.percentBps ?? null,
            tiers: rule.tiers ? [...rule.tiers] : Prisma.DbNull,
            bundlePriceMinor: rule.bundlePriceMinor ?? null,
            conditions: rule.conditions ?? null,
            startsAt: rule.startsAt ?? null,
            endsAt: rule.endsAt ?? null,
            isActive: rule.isActive,
            items: {
              create: rule.items.map((t) => ({
                storeId,
                scope: t.scope,
                categoryId: t.categoryId ?? null,
                productId: t.productId ?? null,
                variantId: t.variantId ?? null,
                quantity: t.quantity,
              })),
            },
          },
        });
      }

      await tx.deliveryZone.createMany({
        data: content.zones.map(({ id, data }, i) => ({ ...data, id, storeId, sortOrder: i })),
      });
      await tx.knowledgeEntry.createMany({
        data: [
          ...content.faqs.map(({ id, data }) => ({ ...data, id, storeId, kind: "FAQ" as const })),
          ...content.policies.map(({ id, data }) => ({
            ...data,
            id,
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
    categories: content.categories.length,
    products: content.products.length,
    variants: content.products.reduce((n, x) => n + x.data.variants.length, 0),
    offers: content.offers.length,
    zones: content.zones.length,
    faqs: content.faqs.length,
    policies: content.policies.length,
  };
}

/** Replaces the invented chats only; real ones in the same store are kept. */
async function seedConversations(storeId: string, spec: StoreSpec) {
  const conversations = buildSeedConversations(spec, new Date());
  const json = (value: unknown) => value as Prisma.InputJsonValue;
  const messageId = (conversationId: string, turn: number, role: "q" | "a") =>
    `${conversationId}-${turn + 1}${role}`;

  await db.$transaction(
    async (tx) => {
      await tx.conversation.deleteMany({
        where: { storeId, visitorId: { startsWith: SEED_VISITOR } },
      });
      await tx.conversation.createMany({
        data: conversations.map(({ id, visitorId, resolved, turns }) => {
          const last = turns.at(-1)!;
          const { outcome, state } = last.result;
          return {
            id,
            storeId,
            visitorId,
            status: resolved ? "CLOSED" : statusAfter(outcome, state.escalated),
            state: json(state),
            language: state.language,
            messageCount: turns.length * 2,
            createdAt: turns[0]!.at,
            lastMessageAt: new Date(last.at.getTime() + last.latencyMs),
          };
        }),
      });
      await tx.message.createMany({
        data: conversations.flatMap(({ id: conversationId, turns }) =>
          turns.flatMap(({ text, at, result, latencyMs, feedback }, i) => [
            {
              id: messageId(conversationId, i, "q"),
              storeId,
              conversationId,
              role: "CUSTOMER" as const,
              content: text,
              createdAt: at,
            },
            {
              id: messageId(conversationId, i, "a"),
              storeId,
              conversationId,
              role: "BOT" as const,
              content: result.reply.text,
              intent: result.intent,
              outcome: result.outcome,
              cards: json(result.reply.cards),
              trace: json(result.trace),
              latencyMs,
              feedback,
              createdAt: new Date(at.getTime() + latencyMs),
            },
          ]),
        ),
      });
      await tx.productMention.createMany({
        data: conversations.flatMap(({ id, turns }) =>
          turns.flatMap(({ at, result }, i) =>
            result.mentions.map((m) => ({
              ...m,
              storeId,
              messageId: messageId(id, i, "a"),
              createdAt: at,
            })),
          ),
        ),
      });
    },
    { timeout: 60_000 },
  );
  return conversations.length;
}

async function main() {
  for (const spec of SEED_STORES) {
    const account = accounts.find((a) => a.key === spec.key);
    if (!account)
      throw new Error(`No seed account for "${spec.key}" in tests/fixtures/test-accounts.json`);
    const store = await upsertOwner(spec, account);
    const counts = await seedContent(store.id, spec);
    const conversations = spec.hasDemoSite ? await seedConversations(store.id, spec) : 0;
    console.log(`✔ ${spec.name} (${account.email}):`, { ...counts, conversations });
  }
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
