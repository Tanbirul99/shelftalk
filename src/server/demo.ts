import "server-only";
import { getAssistantData } from "@/server/assistant/snapshot";
import { findStoreById } from "@/server/repositories/stores";

/** The fictional shop created by `npm run db:seed` (prisma/seed.ts). */
const DEMO_STORE_ID = "seed-store-deshi";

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
