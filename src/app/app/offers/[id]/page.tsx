import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/components/dashboard/page-header";
import { PageSkeleton } from "@/components/dashboard/page-skeleton";
import { requireStoreForData } from "@/server/dal";
import { listCategories } from "@/server/repositories/categories";
import { getOffer, listOfferRules } from "@/server/repositories/offers";
import { listProductOptions } from "@/server/repositories/products";
import { NotFoundError } from "@/server/repositories/tenant";
import { OfferForm } from "../offer-form";

export const metadata: Metadata = { title: "Edit offer" };

export default function EditOfferPage({ params }: PageProps<"/app/offers/[id]">) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Edit offer"
        description="Changes apply to the assistant's answers immediately."
      />
      <Suspense fallback={<PageSkeleton />}>
        <EditOfferForm params={params} />
      </Suspense>
    </div>
  );
}

async function EditOfferForm({ params }: Pick<PageProps<"/app/offers/[id]">, "params">) {
  const { id } = await params;
  const { store } = await requireStoreForData();
  const offer = await getOffer(store.id, id).catch((error: unknown) => {
    if (error instanceof NotFoundError) notFound();
    throw error;
  });
  const [products, categories, otherOffers] = await Promise.all([
    listProductOptions(store.id),
    listCategories(store.id),
    listOfferRules(store.id),
  ]);
  return (
    <OfferForm
      offer={offer}
      products={products}
      categories={categories}
      otherOffers={otherOffers}
    />
  );
}
