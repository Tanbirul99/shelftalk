import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { INITIAL_STATE } from "@/core/engine";

/** Conversations and Analytics against a real database, with numbers counted by hand. */
const hasDb = !!process.env.DATABASE_URL;

describe.skipIf(!hasDb)("conversations and analytics", async () => {
  const { db } = await import("@/server/db");
  const inbox = await import("@/server/repositories/inbox");
  const { getAnalytics } = await import("@/server/repositories/analytics");
  const { NotFoundError } = await import("@/server/repositories/tenant");

  const run = randomUUID().slice(0, 8);
  const NOW = new Date("2026-12-13T06:00:00Z"); // noon in Dhaka
  const userIds = [`in-a-${run}`, `in-b-${run}`];
  let storeA = "";
  let storeB = "";

  type Outcome = "ANSWERED" | "CLARIFY" | "NOT_FOUND" | "FALLBACK" | "ESCALATION" | "REFUSED";
  type Turn = { ask: string; intent: string; outcome: Outcome; product?: [string, boolean] };

  async function chat(
    storeId: string,
    at: string,
    turns: Turn[],
    extra: { isTest?: boolean; status?: "ANSWERED" | "UNRESOLVED" | "ESCALATED" } = {},
  ) {
    const start = new Date(at).getTime();
    const { id } = await db.conversation.create({
      data: {
        storeId,
        visitorId: `visitor-${randomUUID()}`,
        status: "ANSWERED",
        state: { ...INITIAL_STATE, escalated: extra.status === "ESCALATED" } as object,
        messageCount: turns.length * 2,
        createdAt: new Date(start),
        lastMessageAt: new Date(start + turns.length * 1000),
        ...extra,
      },
    });
    for (const [i, t] of turns.entries()) {
      // Question and answer share a timestamp on purpose: the order must still be right.
      const createdAt = new Date(start + i * 1000);
      await db.message.create({
        data: {
          storeId,
          conversationId: id,
          role: "BOT",
          content: `Reply ${i}`,
          intent: t.intent,
          outcome: t.outcome,
          createdAt,
          mentions: t.product && {
            create: { storeId, productName: t.product[0], wasInStock: t.product[1], createdAt },
          },
        },
      });
      await db.message.create({
        data: { storeId, conversationId: id, role: "CUSTOMER", content: t.ask, createdAt },
      });
    }
    return id;
  }

  let honey = "";
  let complaint = "";

  beforeAll(async () => {
    for (const id of userIds)
      await db.user.create({ data: { id, name: "Insights", email: `${id}@shelftalk.test` } });
    const [a, b] = await Promise.all(
      userIds.map((ownerId, i) =>
        db.store.create({ data: { ownerId, name: `Store ${i}`, publicKey: `pk_in${i}${run}` } }),
      ),
    );
    storeA = a!.id;
    storeB = b!.id;

    honey = await chat(storeA, "2026-12-13T05:00:00Z", [
      { ask: "honey?", intent: "availability", outcome: "ANSWERED", product: ["Honey", true] },
      { ask: "1 kg?", intent: "availability", outcome: "ANSWERED", product: ["Honey", false] },
    ]);
    await chat(
      storeA,
      "2026-12-12T17:59:00Z", // 23:59 on the 12th in Dhaka
      [{ ask: "Egg ache?", intent: "availability", outcome: "NOT_FOUND" }],
      { status: "UNRESOLVED" },
    );
    await chat(
      storeA,
      "2026-12-12T18:00:00Z", // midnight: already the 13th in Dhaka
      [{ ask: "egg ache", intent: "availability", outcome: "NOT_FOUND" }],
      { status: "UNRESOLVED" },
    );
    complaint = await chat(
      storeA,
      "2026-12-10T05:00:00Z",
      [{ ask: "50% kharap product", intent: "complaint", outcome: "ESCALATION" }],
      { status: "ESCALATED" },
    );
    // Not counted: a Playground test, a chat from before the range and another store's chat.
    const honeyTurn: Turn = {
      ask: "secret honey",
      intent: "price",
      outcome: "ANSWERED",
      product: ["Honey", false],
    };
    await chat(storeA, "2026-12-13T05:00:00Z", [honeyTurn], { isTest: true });
    await chat(storeA, "2026-12-06T17:59:00Z", [honeyTurn]);
    await chat(storeB, "2026-12-13T05:00:00Z", [honeyTurn]);
  });

  afterAll(async () => {
    await db.user.deleteMany({ where: { id: { in: userIds } } });
    await db.$disconnect();
  });

  it("counts exactly the customer conversations of the range", async () => {
    const { kpis, perDay, intents, products, demand, questions } = await getAnalytics(
      storeA,
      7,
      NOW,
    );
    expect(kpis).toEqual({
      conversations: 4,
      escalated: 1,
      replies: 5,
      answeredPercent: 40,
      unanswered: 2,
      unansweredPercent: 40,
    });
    expect(perDay.map((d) => d.count)).toEqual([0, 0, 0, 1, 0, 1, 2]);
    expect(perDay.at(-1)!.day).toBe("2026-12-13");
    expect(intents).toEqual([
      { intent: "availability", count: 4 },
      { intent: "complaint", count: 1 },
    ]);
    expect(products).toEqual([{ productId: null, name: "Honey", conversations: 1 }]);
    expect(demand).toMatchObject([{ name: "Honey", conversations: 1, inStockNow: null }]);
    expect(questions).toMatchObject([{ count: 2 }]);
    expect(questions[0]!.text.toLowerCase()).toContain("egg ache");
  });

  it("is empty, not broken, for a store without chats in the range", async () => {
    const { kpis, products, questions } = await getAnalytics(
      storeB,
      7,
      new Date("2026-06-01T00:00:00Z"),
    );
    expect(kpis).toMatchObject({ conversations: 0, answeredPercent: null });
    expect([...products, ...questions]).toEqual([]);
  });

  it("filters, searches and never lists tests or other stores", async () => {
    const all = { filter: "all", q: "", page: 1 } as const;
    expect(await inbox.countByStatus(storeA)).toEqual({
      all: 5,
      escalated: 1,
      unresolved: 2,
      answered: 2,
      closed: 0,
    });
    expect((await inbox.listConversations(storeA, all)).items[0]).toMatchObject({
      id: honey,
      firstQuestion: "honey?",
    });
    const found = (q: string) =>
      inbox.listConversations(storeA, { ...all, q }).then((r) => r.total);
    expect(await found("EGG")).toBe(2);
    expect(await found("50%")).toBe(1);
    expect(await found("%")).toBe(1); // a literal %, not "anything"
    expect((await inbox.listConversations(storeA, { ...all, page: 99 })).items).toEqual([]);
    expect((await inbox.listConversations(storeB, all)).total).toBe(1);
  });

  it("shows question before answer, and nothing from another store", async () => {
    const transcript = await inbox.getTranscript(storeA, honey);
    expect(transcript!.messages.map((m) => m.role)).toEqual(["CUSTOMER", "BOT", "CUSTOMER", "BOT"]);
    expect(await inbox.getTranscript(storeB, honey)).toBeNull();
  });

  it("marks a chat resolved and puts it back as it was", async () => {
    const status = () => inbox.getTranscript(storeA, complaint).then((t) => t!.status);
    await expect(inbox.setResolved(storeB, complaint, true)).rejects.toThrow(NotFoundError);
    expect(await status()).toBe("ESCALATED");
    await inbox.setResolved(storeA, complaint, true);
    expect(await status()).toBe("CLOSED");
    await inbox.setResolved(storeA, complaint, false);
    expect(await status()).toBe("ESCALATED");
  });
});
