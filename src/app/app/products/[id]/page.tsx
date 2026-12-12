import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/components/dashboard/page-header";
import { PageSkeleton } from "@/components/dashboard/page-skeleton";
import { requireStoreForData } from "@/server/dal";
import { listCategories } from "@/server/repositories/categories";
import { getProduct, listProductOptions } from "@/server/repositories/products";
import { NotFoundError } from "@/server/repositories/tenant";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Edit product" };

export default function EditProductPage({ params }: PageProps<"/app/products/[id]">) {
  return (
    <div className="space-y-6">
      <PageHeader title="Edit product" description="Sizes, prices, details and matching words." />
      <Suspense fallback={<PageSkeleton />}>
        <EditProductForm params={params} />
      </Suspense>
    </div>
  );
}

async function EditProductForm({ params }: Pick<PageProps<"/app/products/[id]">, "params">) {
  const { id } = await params;
  const { store } = await requireStoreForData();
  const product = await getProduct(store.id, id).catch((error: unknown) => {
    if (error instanceof NotFoundError) notFound();
    throw error;
  });
  const [categories, options] = await Promise.all([
    listCategories(store.id),
    listProductOptions(store.id),
  ]);
  return <ProductForm product={product} categories={categories} productOptions={options} />;
}
