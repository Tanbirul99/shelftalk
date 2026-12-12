import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/dashboard/placeholder-page";

export const metadata: Metadata = { title: "Delivery" };

export default function Page() {
  return (
    <PlaceholderPage
      href="/app/delivery"
      phase={2}
      emptyTitle="No delivery zones yet"
      emptyText="Set delivery charges by district so the assistant can answer “How much to Rangpur?” exactly."
    />
  );
}
