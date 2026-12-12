import { randomBytes } from "node:crypto";
import type { CreateStoreData } from "@/core/store/schema";
import { db } from "@/server/db";

const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

/** pk_ + 24 base62 chars (~143 bits). Non-secret: it only identifies the store in the embed snippet. */
export function generatePublicKey(): string {
  const bytes = randomBytes(24);
  let key = "";
  for (const byte of bytes) {
    // The small modulo bias is irrelevant for a non-secret identifier.
    key += BASE62[byte % 62];
  }
  return `pk_${key}`;
}

/** Fields safe to use in the dashboard (no internal-only columns). */
const storeSummarySelect = {
  id: true,
  name: true,
  publicKey: true,
  phone: true,
  whatsapp: true,
  currency: true,
  defaultLanguage: true,
  createdAt: true,
} as const;

export type StoreSummary = Awaited<ReturnType<typeof findStoreByOwner>>;

export async function findStoreByOwner(ownerId: string) {
  return db.store.findUnique({
    where: { ownerId },
    select: storeSummarySelect,
  });
}

export async function createStoreForOwner(ownerId: string, data: CreateStoreData) {
  return db.store.create({
    data: {
      ownerId,
      name: data.name,
      phone: data.phone,
      whatsapp: data.whatsapp,
      defaultLanguage: data.defaultLanguage,
      publicKey: generatePublicKey(),
      widgetSettings: {
        botName: `${data.name} Assistant`,
        color: "#047857",
        position: "right",
        welcome: {
          en: "Hi! Ask me about products, prices, offers or delivery.",
          bn: "হ্যালো! পণ্য, দাম, অফার বা ডেলিভারি নিয়ে জিজ্ঞেস করুন।",
        },
        suggestions: [],
      },
    },
    select: storeSummarySelect,
  });
}
