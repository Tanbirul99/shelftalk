import type { Metadata } from "next";
import { Suspense } from "react";
import { getNavItem } from "@/components/dashboard/nav";
import { PageHeader } from "@/components/dashboard/page-header";
import { PageSkeleton } from "@/components/dashboard/page-skeleton";
import { getAi } from "@/server/assistant/ai-provider";
import { requireStoreForData } from "@/server/dal";
import { countStoreContent } from "@/server/repositories/products";
import { Playground } from "./playground";

export const metadata: Metadata = { title: "Playground" };

export default function PlaygroundPage() {
  const nav = getNavItem("/app/playground");
  return (
    <div className="space-y-6">
      <PageHeader title={nav.title} description={nav.description} />
      <Suspense fallback={<PageSkeleton />}>
        <PlaygroundContent />
      </Suspense>
    </div>
  );
}

async function PlaygroundContent() {
  const { store } = await requireStoreForData();
  const counts = await countStoreContent(store.id);
  return (
    <Playground
      storeName={store.name}
      hasProducts={counts.products > 0}
      aiModel={getAi()?.provider.model ?? null}
    />
  );
}
