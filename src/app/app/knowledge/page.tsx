import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/dashboard/placeholder-page";

export const metadata: Metadata = { title: "Knowledge" };

export default function Page() {
  return (
    <PlaceholderPage
      href="/app/knowledge"
      phase={2}
      emptyTitle="No FAQs or policies yet"
      emptyText="Add the questions you answer every day, plus your return and delivery policies."
    />
  );
}
