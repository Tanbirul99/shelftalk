import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/** The daily AI cap against the real database, including parallel calls. */
const hasDb = !!process.env.DATABASE_URL;

describe.skipIf(!hasDb)("daily AI cap", async () => {
  const { db } = await import("@/server/db");
  const { reserveAiCall } = await import("@/server/repositories/usage");

  const id = `it-usage-${randomUUID().slice(0, 8)}`;
  // Far-off days, so the test never touches today's real global counter.
  const day1 = new Date("2001-01-01T12:00:00+06:00");
  const day2 = new Date("2001-01-02T00:30:00+06:00");
  const clean = () =>
    db.usageCounter.deleteMany({ where: { windowStart: { lt: new Date("2001-02-01") } } });

  beforeAll(async () => {
    await clean();
    await db.user.create({ data: { id, name: "Usage test", email: `${id}@shelftalk.test` } });
    await db.store.create({
      data: { id, ownerId: id, name: "Usage test", publicKey: `pk_${id}`, dailyAiLimit: 5 },
    });
  });
  afterAll(async () => {
    await clean();
    await db.user.deleteMany({ where: { id } }); // deletes the store too
    await db.$disconnect();
  });

  it("lets exactly the store limit through, even in parallel", async () => {
    const results = await Promise.all(
      Array.from({ length: 12 }, () => reserveAiCall(id, 100, day1)),
    );
    expect(results.filter(Boolean)).toHaveLength(5);
  });

  it("starts again at midnight in Dhaka and respects the global limit", async () => {
    expect(await reserveAiCall(id, 2, day2)).toBe(true);
    expect(await reserveAiCall(id, 2, day2)).toBe(true);
    expect(await reserveAiCall(id, 2, day2)).toBe(false);
    expect(await reserveAiCall(id, 0, day2)).toBe(false);
  });

  it("refuses unknown stores", async () => {
    expect(await reserveAiCall("no-such-store", 100, day1)).toBe(false);
  });
});
