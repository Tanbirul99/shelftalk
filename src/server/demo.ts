import "server-only";
import { getAssistantData } from "@/server/assistant/snapshot";
import { DEMO_STORE_ID, isDemoMode } from "@/server/demo-mode";
import { lastConversationAt } from "@/server/repositories/analytics";
import { findStoreById } from "@/server/repositories/stores";

/** The demo shop's website shows the same data the assistant answers from. */
export async function getDemoShop() {
  const store = await findStoreById(DEMO_STORE_ID);
  if (!store) return null;
  const { snapshot } = await getAssistantData(store.id);
  return {
    name: store.name,
    publicKey: store.publicKey,
    categories: snapshot.categories
      .map((c) => ({ ...c, products: snapshot.products.filter((p) => p.categoryId === c.id) }))
      .filter((c) => c.products.length > 0),
  };
}

export type DemoShop = NonNullable<Awaited<ReturnType<typeof getDemoShop>>>;

/**
 * "Today" for reports. The public demo's chats were made once, on the day it was seeded, so its
 * reports count back from the newest chat instead of slowly running empty.
 */
export async function reportDate(storeId: string): Promise<Date> {
  return (isDemoMode() && (await lastConversationAt(storeId))) || new Date();
}
