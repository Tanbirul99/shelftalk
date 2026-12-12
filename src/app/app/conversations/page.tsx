import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/dashboard/placeholder-page";

export const metadata: Metadata = { title: "Conversations" };

export default function Page() {
  return (
    <PlaceholderPage
      href="/app/conversations"
      phase={6}
      emptyTitle="No conversations yet"
      emptyText="Customer chats from your website appear here, with the reasoning behind every answer."
    />
  );
}
