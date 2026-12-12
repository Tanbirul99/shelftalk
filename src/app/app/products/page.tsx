import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Package, Plus } from "lucide-react";
import { PRODUCT_STATUSES, type ProductStatus } from "@/core/catalog/schema";
import { EmptyState } from "@/components/dashboard/empty-state";
import { getNavItem } from "@/components/dashboard/nav";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { PageSkeleton } from "@/components/dashboard/page-skeleton";
import { requireStoreForData } from "@/server/dal";
import { listCategories } from "@/server/repositories/categories";
import { listProducts } from "@/server/repositories/products";
import { CategoriesPanel } from "./categories-panel";
import { ProductFilters } from "./product-filters";
import { ProductsTable } from "./products-table";

export const metadata: Metadata = { title: "Products" };

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function ProductsPage({ searchParams }: PageProps<"/app/products">) {
  const nav = getNavItem("/app/products");
  return (
    <div className="space-y-6">
      <PageHeader
        title={nav.title}
        description={nav.description}
        actions={
          <Button asChild>
            <Link href="/app/products/new">
              <Plus aria-hidden /> Add product
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<PageSkeleton />}>
        <ProductsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** Reads the URL and the database, so it streams in behind the Suspense boundary above. */
async function ProductsContent({ searchParams }: Pick<PageProps<"/app/products">, "searchParams">) {
  const { store } = await requireStoreForData();
  const sp = await searchParams;
  const tab = one(sp.tab) === "categories" ? "categories" : "products";
  const q = one(sp.q)?.slice(0, 100) ?? "";
  const categoryId = one(sp.category) || undefined;
  const statusParam = one(sp.status);
  const status = PRODUCT_STATUSES.includes(statusParam as ProductStatus)
    ? (statusParam as ProductStatus)
    : undefined;

  const [products, categories] = await Promise.all([
    listProducts(store.id, { q, categoryId, status }),
    listCategories(store.id),
  ]);
  const filtered = Boolean(q || categoryId || status);

  return (
    <div className="space-y-6">
      <nav className="flex gap-1 border-b" aria-label="Product sections">
        {(["products", "categories"] as const).map((t) => (
          <Link
            key={t}
            href={t === "products" ? "/app/products" : "/app/products?tab=categories"}
            aria-current={tab === t ? "page" : undefined}
            className="-mb-px border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground capitalize hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:text-foreground"
          >
            {t}{" "}
            <span className="text-xs text-muted-foreground tabular-nums">
              ({t === "products" ? products.length : categories.length})
            </span>
          </Link>
        ))}
      </nav>

      {tab === "categories" ? (
        <CategoriesPanel categories={categories} />
      ) : products.length === 0 && !filtered ? (
        <EmptyState
          icon={Package}
          title="No products yet"
          description="Add products with sizes, prices and stock. The assistant answers only from what you add here."
          action={
            <Button asChild>
              <Link href="/app/products/new">
                <Plus aria-hidden /> Add your first product
              </Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          <ProductFilters categories={categories} q={q} categoryId={categoryId} status={status} />
          {products.length === 0 ? (
            <p className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
              No products match these filters.
            </p>
          ) : (
            <ProductsTable products={products} />
          )}
        </div>
      )}
    </div>
  );
}
