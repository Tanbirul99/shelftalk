import { randomBytes } from "node:crypto";
import type { CreateStoreData } from "@/core/store/schema";
import {
  DEFAULT_COLOR,
  DEFAULT_WELCOME,
  type WidgetSettings,
  readWidgetSettings,
} from "@/core/widget/schema";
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

/** The contact numbers are part of the assistant's answers, so its cached data must refresh. */
export async function updateStoreProfile(storeId: string, data: CreateStoreData) {
  await db.store.update({
    where: { id: storeId },
    data: {
      name: data.name,
      phone: data.phone,
      whatsapp: data.whatsapp,
      defaultLanguage: data.defaultLanguage,
      contentVersion: { increment: 1 },
    },
  });
}

export async function findStoreOwnerId(id: string) {
  const store = await db.store.findUnique({ where: { id }, select: { ownerId: true } });
  return store?.ownerId ?? null;
}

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
        color: DEFAULT_COLOR,
        position: "right",
        welcome: DEFAULT_WELCOME,
        suggestions: [],
      },
    },
    select: storeSummarySelect,
  });
}

const widgetSelect = {
  id: true,
  name: true,
  publicKey: true,
  phone: true,
  whatsapp: true,
  defaultLanguage: true,
  allowedDomains: true,
  widgetSettings: true,
} as const;

/** The store behind a widget key, for the public widget routes. Null for unknown keys. */
export async function findStoreByKey(publicKey: string) {
  if (!/^pk_[0-9A-Za-z]{8,37}$/.test(publicKey)) return null;
  const store = await db.store.findUnique({ where: { publicKey }, select: widgetSelect });
  return store && withSettings(store);
}

export async function getWidgetSetup(storeId: string) {
  return withSettings(
    await db.store.findUniqueOrThrow({ where: { id: storeId }, select: widgetSelect }),
  );
}

export async function findStoreById(id: string) {
  return db.store.findUnique({ where: { id }, select: { id: true, name: true, publicKey: true } });
}

export type WidgetStore = Awaited<ReturnType<typeof getWidgetSetup>>;

function withSettings<T extends { name: string; widgetSettings: unknown }>(
  store: T,
): Omit<T, "widgetSettings"> & { widgetSettings: WidgetSettings } {
  return { ...store, widgetSettings: readWidgetSettings(store.widgetSettings, store.name) };
}

export async function saveWidgetSetup(
  storeId: string,
  data: { settings: WidgetSettings; allowedDomains: string[] },
) {
  await db.store.update({
    where: { id: storeId },
    data: { widgetSettings: data.settings, allowedDomains: data.allowedDomains },
  });
}
