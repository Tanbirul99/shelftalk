import "server-only";
import { createHmac } from "node:crypto";
import { startOfDhakaDay, toDhakaDateString } from "@/core/time/dhaka";
import { deleteOldCounters, increment } from "@/server/repositories/usage";

/**
 * Limits for the public widget. They live in the database, so they hold across server
 * instances without another service. Generous for a person, tight for a script.
 */
export const CHAT_LIMITS = {
  visitorPerMinute: 12,
  ipPerMinute: 40,
  ipPerDay: 600,
  storePerDay: 3_000,
} as const;
const FEEDBACK_PER_MINUTE = 60;

export type LimitResult = "ok" | "too_fast" | "busy";

export async function checkChatLimits(
  request: { storeId: string; visitorId: string; ip: string },
  now = new Date(),
): Promise<LimitResult> {
  const minute = new Date(Math.floor(now.getTime() / 60_000) * 60_000);
  const today = startOfDhakaDay(toDhakaDateString(now));
  const { storeId } = request;
  const ip = hash(request.ip);

  // Cheapest to abuse first. A refused message doesn't use up the store's daily share.
  if (!(await increment(`chat:min:ip:${ip}`, minute, CHAT_LIMITS.ipPerMinute))) return "too_fast";
  const visitor = `chat:min:v:${storeId}:${hash(request.visitorId)}`;
  if (!(await increment(visitor, minute, CHAT_LIMITS.visitorPerMinute))) return "too_fast";
  if (!(await increment(`chat:day:ip:${ip}`, today, CHAT_LIMITS.ipPerDay))) return "busy";
  if (!(await increment(`chat:day:${storeId}`, today, CHAT_LIMITS.storePerDay))) return "busy";
  return "ok";
}

export async function checkFeedbackLimit(ip: string, now = new Date()): Promise<boolean> {
  const minute = new Date(Math.floor(now.getTime() / 60_000) * 60_000);
  return increment(`feedback:min:ip:${hash(ip)}`, minute, FEEDBACK_PER_MINUTE);
}

/** Roughly once per hundred messages is often enough. */
export async function tidyCounters() {
  if (Math.random() < 0.01) await deleteOldCounters();
}

/** IP addresses are personal data: only a keyed hash is stored, and only for a few days. */
function hash(value: string): string {
  return createHmac("sha256", process.env.BETTER_AUTH_SECRET ?? "shelftalk")
    .update(value)
    .digest("base64url")
    .slice(0, 22);
}

/**
 * The caller's address as the hosting platform reports it. Vercel sets these headers itself;
 * on your own server, put a proxy in front that overwrites them.
 */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return headers.get("x-real-ip")?.trim() || forwarded || "unknown";
}
