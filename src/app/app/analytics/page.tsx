import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/dashboard/placeholder-page";

export const metadata: Metadata = { title: "Analytics" };

export default function Page() {
  return (
    <PlaceholderPage
      href="/app/analytics"
      phase={6}
      emptyTitle="No analytics yet"
      emptyText="See top questions, the products customers want and questions the assistant couldn't answer."
    />
  );
}
