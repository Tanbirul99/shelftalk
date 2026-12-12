import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";

/**
 * The assistant against the real database: snapshot loading (tenant-scoped, ACTIVE and
 * published only), the contentVersion cache, and saving conversations, messages and
 * product mentions. Uses the seed stores (`npm run db:seed` runs before tests in CI).
 */
const hasDb = !!process.env.DATABASE_URL;
const DESHI = "seed-store-deshi";
const GREEN = "seed-store-greenleaf";

describe.skipIf(!hasDb)("assistant persistence", async () => {
  const { db } = await import("@/server/db");
  const { loadStoreSnapshot, getAssistantData } = await import("@/server/assistant/snapshot");
  const { handleMessage } = await import("@/server/assistant/handle-message");
  const { NotFoundError } = await import("@/server/repositories/tenant");

  const visitorId = `it-${randomUUID().slice(0, 8)}`;
  const send = (storeId: string, conversationId: string | null, text: string) =>
    handleMessage({ storeId, conversationId, visitorId, isTest: true, text });

  afterAll(async () => {
    await db.conversation.deleteMany({ where: { visitorId } });
    await db.$disconnect();
  });

  it("loads only this store's ACTIVE products and published knowledge", async () => {
    const snapshot = await loadStoreSnapshot(DESHI);
    const names = snapshot.products.map((p) => p.name);
    expect(names).toContain("Mustard Flower Honey");
    expect(names).not.toContain("Garam Masala"); // DRAFT
    expect(names).not.toContain("Moringa Powder"); // other store
    expect(snapshot.offers.every((o) => o.isActive)).toBe(true);
    expect(snapshot.policies.some((p) => p.policyType === "RETURN")).toBe(true);
  });

  it("rebuilds the cached index when contentVersion changes", async () => {
    const first = await getAssistantData(GREEN);
    expect(await getAssistantData(GREEN)).toBe(first);
    await db.store.update({ where: { id: GREEN }, data: { contentVersion: { increment: 1 } } });
    const second = await getAssistantData(GREEN);
    expect(second).not.toBe(first);
    expect(second.version).toBe(first.version + 1);
  });

  it("saves both messages, the trace, state and mentions (S1)", async () => {
    const one = await send(DESHI, null, "Do you have honey?");
    const two = await send(DESHI, one.conversationId, "What about the 1kg package?");
    expect(two.conversationId).toBe(one.conversationId);
    expect(two.result.reply.text).toContain("1 kg ৳980");

    const conversation = await db.conversation.findUniqueOrThrow({
      where: { id: one.conversationId },
      include: { messages: { orderBy: { createdAt: "asc" }, include: { mentions: true } } },
    });
    expect(conversation).toMatchObject({
      storeId: DESHI,
      isTest: true,
      status: "ANSWERED",
      messageCount: 4,
    });
    expect(conversation.messages.map((m) => m.role)).toEqual([
      "CUSTOMER",
      "BOT",
      "CUSTOMER",
      "BOT",
    ]);
    const bot = conversation.messages[3]!;
    expect(bot).toMatchObject({ intent: "availability", outcome: "ANSWERED", usedAi: false });
    expect((bot.trace as { handler: string }).handler).toBe("list_size");
    expect(bot.mentions.map((m) => m.variantId)).toContain("dp-var-mustard-honey-1kg");
    expect((conversation.state as { focusProductIds: string[] }).focusProductIds).toHaveLength(3);
  });

  it("records out-of-stock demand (S4) and escalates complaints (S7)", async () => {
    const oos = await send(DESHI, null, "5L mustard oil available?");
    const mention = await db.productMention.findFirst({
      where: { messageId: oos.messageId, variantId: "dp-var-mustard-oil-5litre" },
    });
    expect(mention?.wasInStock).toBe(false);

    const complaint = await send(DESHI, null, "My order says delivered but I didn't get it");
    const conversation = await db.conversation.findUniqueOrThrow({
      where: { id: complaint.conversationId },
    });
    expect(conversation.status).toBe("ESCALATED");
  });

  it("never continues another store's conversation", async () => {
    const deshiChat = await send(DESHI, null, "hi");
    await expect(send(GREEN, deshiChat.conversationId, "honey price")).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});
