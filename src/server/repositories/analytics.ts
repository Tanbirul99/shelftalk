import { dhakaRange, groupQuestions, percentOf } from "@/core/analytics";
import { toDhakaDateString } from "@/core/time/dhaka";
import { db } from "@/server/db";

/**
 * Every number covers the customer conversations that STARTED in the range, so the chart, the
 * cards and the tables always agree with each other. Playground tests are left out.
 */

const UNANSWERED = ["NOT_FOUND", "FALLBACK"] as const;

const scope = (storeId: string, range: { since: Date; until: Date }) => ({
  storeId,
  isTest: false,
  messageCount: { gt: 0 },
  createdAt: { gte: range.since, lt: range.until },
});

export async function getKpis(storeId: string, range: { since: Date; until: Date }) {
  const conversation = scope(storeId, range);
  const [conversations, escalated, outcomes] = await Promise.all([
    db.conversation.count({ where: conversation }),
    db.conversation.count({
      where: { ...conversation, messages: { some: { outcome: "ESCALATION" } } },
    }),
    db.message.groupBy({
      by: ["outcome"],
      where: { storeId, role: "BOT", conversation },
      _count: true,
    }),
  ]);
  const count = (...names: string[]) =>
    outcomes.reduce((sum, o) => sum + (names.includes(o.outcome ?? "") ? o._count : 0), 0);
  const replies = outcomes.reduce((sum, o) => sum + o._count, 0);
  return {
    conversations,
    escalated,
    replies,
    answeredPercent: percentOf(count("ANSWERED"), replies),
    unanswered: count(...UNANSWERED),
    unansweredPercent: percentOf(count(...UNANSWERED), replies),
  };
}

export type Kpis = Awaited<ReturnType<typeof getKpis>>;

/** Customer questions the assistant had no answer for, the most repeated first. */
export async function unansweredQuestions(
  storeId: string,
  { since, until }: { since: Date; until: Date },
  take: number,
) {
  const rows = await db.$queryRaw<{ text: string; at: Date; conversationId: string }[]>`
    SELECT question.content AS text, bot."createdAt" AS at, bot."conversationId"
    FROM message bot
    JOIN conversation c ON c.id = bot."conversationId"
    JOIN LATERAL (
      SELECT content FROM message
      WHERE "conversationId" = bot."conversationId" AND role = 'CUSTOMER'
        AND "createdAt" <= bot."createdAt"
      ORDER BY "createdAt" DESC LIMIT 1
    ) question ON true
    WHERE bot."storeId" = ${storeId} AND c."storeId" = ${storeId} AND NOT c."isTest"
      AND c."createdAt" >= ${since} AND c."createdAt" < ${until}
      AND bot.role = 'BOT' AND bot.outcome IN ('NOT_FOUND', 'FALLBACK')
    ORDER BY bot."createdAt" DESC
    LIMIT 1000`;
  return groupQuestions(rows).slice(0, take);
}

/** Sizes customers asked for while they were out of stock, with the stock right now. */
export async function outOfStockDemand(
  storeId: string,
  { since, until }: { since: Date; until: Date },
  take: number,
) {
  return db.$queryRaw<
    {
      productId: string | null;
      name: string;
      size: string | null;
      conversations: number;
      lastAt: Date;
      inStockNow: boolean | null;
    }[]
  >`
    SELECT m."productId", max(m."productName") AS name, v.name AS size,
      count(DISTINCT c.id)::int AS conversations, max(m."createdAt") AS "lastAt",
      bool_or(NOT v."trackStock" OR v."stockQty" > 0) AS "inStockNow"
    FROM product_mention m
    JOIN message b ON b.id = m."messageId"
    JOIN conversation c ON c.id = b."conversationId"
    LEFT JOIN product_variant v ON v.id = m."variantId" AND v."storeId" = ${storeId}
    WHERE m."storeId" = ${storeId} AND c."storeId" = ${storeId} AND NOT c."isTest"
      AND c."createdAt" >= ${since} AND c."createdAt" < ${until}
      AND NOT m."wasInStock"
    GROUP BY m."productId", m."variantId", v.name,
      CASE WHEN m."productId" IS NULL THEN m."productName" END
    ORDER BY conversations DESC, "lastAt" DESC, name
    LIMIT ${take}`;
}

/** Conversations, products and questions behind the Analytics page. */
export async function getAnalytics(storeId: string, days: number, now: Date) {
  const range = dhakaRange(days, now);
  const { since, until } = range;
  const [kpis, started, intents, products, demand, questions] = await Promise.all([
    getKpis(storeId, range),
    db.conversation.findMany({ where: scope(storeId, range), select: { createdAt: true } }),
    db.message.groupBy({
      by: ["intent"],
      where: {
        storeId,
        role: "BOT",
        intent: { not: null },
        conversation: scope(storeId, range),
      },
      _count: { id: true },
      orderBy: [{ _count: { id: "desc" } }, { intent: "asc" }],
      take: 8,
    }),
    db.$queryRaw<{ productId: string | null; name: string; conversations: number }[]>`
      SELECT m."productId", max(m."productName") AS name, count(DISTINCT c.id)::int AS conversations
      FROM product_mention m
      JOIN message b ON b.id = m."messageId"
      JOIN conversation c ON c.id = b."conversationId"
      WHERE m."storeId" = ${storeId} AND c."storeId" = ${storeId} AND NOT c."isTest"
        AND c."createdAt" >= ${since} AND c."createdAt" < ${until}
      GROUP BY m."productId", CASE WHEN m."productId" IS NULL THEN m."productName" END
      ORDER BY conversations DESC, name
      LIMIT 8`,
    outOfStockDemand(storeId, range, 8),
    unansweredQuestions(storeId, range, 10),
  ]);

  const perDay = new Map(range.days.map((day) => [day, 0]));
  for (const { createdAt } of started) {
    const day = toDhakaDateString(createdAt);
    perDay.set(day, (perDay.get(day) ?? 0) + 1);
  }
  return {
    kpis,
    perDay: [...perDay].map(([day, count]) => ({ day, count })),
    intents: intents.map((i) => ({ intent: i.intent!, count: i._count.id })),
    products,
    demand,
    questions,
  };
}

/** When the newest customer conversation started (the public demo counts back from it). */
export async function lastConversationAt(storeId: string): Promise<Date | null> {
  const { _max } = await db.conversation.aggregate({
    where: { storeId, isTest: false, messageCount: { gt: 0 } },
    _max: { createdAt: true },
  });
  return _max.createdAt;
}
