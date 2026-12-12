import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/dashboard/placeholder-page";

export const metadata: Metadata = { title: "Products" };

export default function Page() {
  return (
    <PlaceholderPage
      href="/app/products"
      phase={2}
      emptyTitle="No products yet"
      emptyText="Add products with sizes, prices and stock. The assistant answers only from what you add here."
    />
  );
}
