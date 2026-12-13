import { startOfDhakaDay, toDhakaDateString } from "@/core/time/dhaka";
import { db } from "@/server/db";

/**
 * Adds one to a counter unless it already reached `limit`. Returns false when it did.
 * One atomic statement, so parallel messages can't slip past the limit.
 */
export async function increment(key: string, windowStart: Date, limit: number): Promise<boolean> {
  if (limit <= 0) return false;
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "usage_counter" AS u ("key", "windowStart", "count")
    VALUES (${key}, ${windowStart}, 1)
    ON CONFLICT ("key", "windowStart") DO UPDATE SET "count" = u."count" + 1
    WHERE u."count" < ${limit}
    RETURNING u."count"`;
  return rows.length > 0;
}

/**
 * Reserves one AI call for today (Asia/Dhaka) against the store's own limit and the limit
 * for the whole installation, which protects the free AI quota.
 */
export async function reserveAiCall(
  storeId: string,
  globalLimit: number,
  now = new Date(),
): Promise<boolean> {
  const store = await db.store.findUnique({
    where: { id: storeId },
    select: { dailyAiLimit: true },
  });
  if (!store) return false;
  const today = startOfDhakaDay(toDhakaDateString(now));
  return (
    (await increment(`ai:day:${storeId}`, today, store.dailyAiLimit)) &&
    (await increment("ai:day:global", today, globalLimit))
  );
}

/** Counters are useless once their window is over; keeps the table small. */
export async function deleteOldCounters(now = new Date()) {
  await db.usageCounter.deleteMany({
    where: { windowStart: { lt: new Date(now.getTime() - 3 * 86_400_000) } },
  });
}
