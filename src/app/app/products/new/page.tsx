import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/dashboard/page-header";
import { PageSkeleton } from "@/components/dashboard/page-skeleton";
import { requireStoreForData } from "@/server/dal";
import { listCategories } from "@/server/repositories/categories";
import { listProductOptions } from "@/server/repositories/products";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Add product" };

export default function NewProductPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Add product"
        description="Sizes, prices and the words customers use for it."
      />
      <Suspense fallback={<PageSkeleton />}>
        <NewProductForm />
      </Suspense>
    </div>
  );
}

async function NewProductForm() {
  const { store } = await requireStoreForData();
  const [categories, options] = await Promise.all([
    listCategories(store.id),
    listProductOptions(store.id),
  ]);
  return <ProductForm categories={categories} productOptions={options} />;
}
