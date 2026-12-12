import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/dashboard/placeholder-page";

export const metadata: Metadata = { title: "Offers" };

export default function Page() {
  return (
    <PlaceholderPage
      href="/app/offers"
      phase={2}
      emptyTitle="No offers yet"
      emptyText="Bulk discounts are what customers ask about most. Create percentage, bulk-tier or combo offers."
    />
  );
}
