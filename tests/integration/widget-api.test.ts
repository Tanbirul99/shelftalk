import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { QUICK_REPLIES, type WidgetReply } from "@/core/widget/reply";

// `after` needs a running Next.js server.
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: () => {},
}));

/** The public widget routes against the real database, called like a browser would. */
const hasDb = !!process.env.DATABASE_URL;
const DESHI = "seed-store-deshi";
const APP = "http://localhost:3000";

describe.skipIf(!hasDb)("widget API", async () => {
  const { db } = await import("@/server/db");
  const { GET } = await import("@/app/api/widget/config/route");
  const chat = await import("@/app/api/widget/chat/route");
  const feedback = await import("@/app/api/widget/feedback/route");
  const { CHAT_LIMITS, checkChatLimits } = await import("@/server/rate-limit");

  const run = randomUUID().slice(0, 8);
  const ownerId = `it-widget-${run}`;
  const shopKey = `pk_itwidget${run}`;
  const visitors: string[] = [];
  const newVisitor = () => {
    const id = randomUUID();
    visitors.push(id);
    return id;
  };
  let deshiKey = "";

  beforeAll(async () => {
    deshiKey = (await db.store.findUniqueOrThrow({ where: { id: DESHI } })).publicKey;
    await db.user.create({
      data: { id: ownerId, name: "Widget test", email: `${ownerId}@shelftalk.test` },
    });
    await db.store.create({
      data: {
        id: ownerId,
        ownerId,
        name: "Widget test",
        publicKey: shopKey,
        allowedDomains: ["https://shop.example.com"],
      },
    });
  });
  afterAll(async () => {
    await db.conversation.deleteMany({ where: { visitorId: { in: visitors } } });
    await db.user.deleteMany({ where: { id: ownerId } }); // deletes the store too
    await db.usageCounter.deleteMany({ where: { windowStart: { lt: new Date("2001-02-01") } } });
    await db.$disconnect();
  });

  const getConfig = (key: string, origin?: string) =>
    GET(
      new Request(`${APP}/api/widget/config?key=${encodeURIComponent(key)}`, {
        headers: origin ? { origin } : {},
      }),
    );
  // A fresh address per call, so the per-minute limit doesn't get in the way.
  const post = (
    route: { POST: (r: Request) => Promise<Response> },
    body: unknown,
    headers: Record<string, string> = {},
  ) =>
    route.POST(
      new Request(`${APP}/api/widget/chat`, {
        method: "POST",
        headers: {
          origin: APP,
          host: "localhost:3000",
          "content-type": "application/json",
          "x-real-ip": `test-${randomUUID()}`,
          ...headers,
        },
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
    );
  const say = async (visitorId: string, text: string, conversationId: string | null = null) => {
    const res = await post(chat, { key: deshiKey, visitorId, conversationId, text });
    expect(res.status).toBe(200);
    return (await res.json()) as WidgetReply;
  };

  it("gives the config only to the store's own websites", async () => {
    const ok = await getConfig(shopKey, "https://shop.example.com");
    expect(ok.status).toBe(200);
    expect(ok.headers.get("access-control-allow-origin")).toBe("https://shop.example.com");
    expect(ok.headers.get("vary")).toBe("Origin");
    expect(Object.keys(await ok.json()).sort()).toEqual([
      "botName",
      "color",
      "language",
      "position",
    ]);

    for (const origin of ["https://evil.example.com", "http://shop.example.com", "null"]) {
      const refused = await getConfig(shopKey, origin);
      expect(refused.status).toBe(403);
      expect(refused.headers.get("access-control-allow-origin")).toBeNull();
    }
    expect((await getConfig("pk_doesnotexist", APP)).status).toBe(404);
    expect((await getConfig("' OR 1=1 --", APP)).status).toBe(404);
  });

  it("answers, remembers the conversation and hides internal details", async () => {
    const visitorId = newVisitor();
    const one = await say(visitorId, "Do you have honey?");
    expect(one.cards.some((c) => c.type === "products")).toBe(true);
    expect(one).not.toHaveProperty("trace");
    const two = await say(visitorId, "What about the 1kg package?", one.conversationId);
    expect(two.conversationId).toBe(one.conversationId);
    expect(two.text).toContain("৳980");
    const quote = await say(visitorId, "3 packs of 500g mustard honey, how much?");
    const price = quote.cards.find((c) => c.type === "price");
    expect(price?.type === "price" && price.quote.decisions).toEqual([]);

    const saved = await db.conversation.findUniqueOrThrow({ where: { id: one.conversationId } });
    expect(saved).toMatchObject({ storeId: DESHI, visitorId, isTest: false });
  });

  it("never opens another visitor's conversation", async () => {
    const mine = await say(newVisitor(), "Do you have honey?");
    const other = await say(newVisitor(), "What about the 1kg package?", mine.conversationId);
    expect(other.conversationId).not.toBe(mine.conversationId);
    const saved = await db.conversation.findUniqueOrThrow({ where: { id: mine.conversationId } });
    expect(saved.messageCount).toBe(2);
  });

  it("offers quick replies the bot understands", async () => {
    for (const language of ["en", "bn"] as const) {
      const t = QUICK_REPLIES[language];
      const visitorId = newVisitor();
      const human = await say(visitorId, t.human);
      expect(human.cards.some((c) => c.type === "contact")).toBe(true);
      expect(human.quickReplies).toEqual([]);
      for (const [text, intent] of [
        [t.delivery, "delivery"],
        [t.offers, "offers"],
      ] as const) {
        const reply = await say(newVisitor(), text);
        const message = await db.message.findUniqueOrThrow({ where: { id: reply.messageId } });
        expect(message.intent, text).toBe(intent);
        expect(reply.language, text).toBe(language);
      }
    }
  });

  it("refuses other origins and malformed requests", async () => {
    const good = { key: deshiKey, visitorId: newVisitor(), conversationId: null, text: "Hi" };
    const status = async (...args: [unknown, Record<string, string>?]) =>
      (await post(chat, ...args)).status;
    expect(await status(good, { origin: "https://evil.example.com" })).toBe(400);
    expect(await status(good, { origin: "null" })).toBe(400);
    expect(await status(good, { "content-type": "text/plain" })).toBe(400);
    expect(await status("{oops")).toBe(400);
    expect(await status({ ...good, text: "   " })).toBe(400);
    expect(await status({ ...good, text: "x".repeat(501) })).toBe(400);
    expect(await status({ ...good, text: "x".repeat(50_000) })).toBe(400);
    expect(await status({ ...good, visitorId: "playground:abcdefghijkl" })).toBe(400);
    expect(await status({ ...good, conversationId: { not: "" } })).toBe(400);
    expect(await status({ ...good, key: "pk_doesnotexist" })).toBe(404);
  });

  it("saves feedback only on the visitor's own replies", async () => {
    const visitorId = newVisitor();
    const { messageId } = await say(visitorId, "Do you have honey?");
    const rate = async (visitor: string, key: string, value: unknown) =>
      (await post(feedback, { key, visitorId: visitor, messageId, value })).status;
    const saved = async () =>
      (await db.message.findUniqueOrThrow({ where: { id: messageId } })).feedback;

    expect(await rate(visitorId, deshiKey, 1)).toBe(204);
    expect(await saved()).toBe(1);
    expect(await rate(newVisitor(), deshiKey, -1)).toBe(404);
    expect(await rate(visitorId, shopKey, -1)).toBe(404);
    expect(await rate(visitorId, deshiKey, 5)).toBe(400);
    expect(await saved()).toBe(1);
    expect(await rate(visitorId, deshiKey, null)).toBe(204);
    expect(await saved()).toBeNull();
  });

  it("slows down one visitor, one address and stops at the daily limits", async () => {
    // Far-off day, so today's counters stay untouched.
    const now = new Date("2001-01-05T12:00:00+06:00");
    const store = ownerId;
    const many = (n: number, request: (i: number) => { visitorId: string; ip: string }) =>
      Promise.all(
        Array.from({ length: n }, (_, i) =>
          checkChatLimits({ storeId: store, ...request(i) }, now),
        ),
      );
    const count = (results: string[], value: string) => results.filter((r) => r === value).length;

    const visitor = await many(20, () => ({ visitorId: "same", ip: "1.1.1.1" }));
    expect(count(visitor, "ok")).toBe(CHAT_LIMITS.visitorPerMinute);
    const address = await many(50, (i) => ({ visitorId: `v${i}`, ip: "2.2.2.2" }));
    expect(count(address, "ok")).toBe(CHAT_LIMITS.ipPerMinute);
    expect(count(address, "too_fast")).toBe(50 - CHAT_LIMITS.ipPerMinute);

    await db.usageCounter.updateMany({
      where: { key: `chat:day:${store}` },
      data: { count: CHAT_LIMITS.storePerDay },
    });
    expect(await many(1, () => ({ visitorId: "new", ip: "3.3.3.3" }))).toEqual(["busy"]);

    const keys = await db.usageCounter.findMany({
      where: { windowStart: { lt: new Date("2001-02-01") } },
    });
    expect(keys.some((k) => /[123]\.[123]\.[123]/.test(k.key))).toBe(false);
  });

  it("returns 429 with a wait time", async () => {
    const visitorId = newVisitor();
    const ip = { "x-real-ip": `test-${run}-fast` };
    const body = { key: deshiKey, visitorId, conversationId: null, text: "hi" };
    let last: Response | undefined;
    // Two windows at most, if the minute changes halfway.
    for (let i = 0; i <= CHAT_LIMITS.visitorPerMinute * 2; i++) {
      last = await post(chat, body, ip);
      if (last.status !== 200) break;
    }
    expect(last?.status).toBe(429);
    expect(last?.headers.get("retry-after")).toBe("60");
    expect(await last?.json()).toEqual({ error: "too_fast" });
  });
});
