import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/dashboard/placeholder-page";

export const metadata: Metadata = { title: "Playground" };

export default function Page() {
  return (
    <PlaceholderPage
      href="/app/playground"
      phase={3}
      emptyTitle="The assistant isn't ready yet"
      emptyText="Once your catalog is in place, chat with your assistant here and see why it answers the way it does."
    />
  );
}
