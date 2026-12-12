import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/dashboard/page-header";
import { PageSkeleton } from "@/components/dashboard/page-skeleton";
import { requireStoreForData } from "@/server/dal";
import { listCategories } from "@/server/repositories/categories";
import { listOfferRules } from "@/server/repositories/offers";
import { listProductOptions } from "@/server/repositories/products";
import { OfferForm } from "../offer-form";

export const metadata: Metadata = { title: "Create offer" };

export default function NewOfferPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Create offer" description="Discounts the assistant can quote exactly." />
      <Suspense fallback={<PageSkeleton />}>
        <NewOfferForm />
      </Suspense>
    </div>
  );
}

async function NewOfferForm() {
  const { store } = await requireStoreForData();
  const [products, categories, otherOffers] = await Promise.all([
    listProductOptions(store.id),
    listCategories(store.id),
    listOfferRules(store.id),
  ]);
  return <OfferForm products={products} categories={categories} otherOffers={otherOffers} />;
}
