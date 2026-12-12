import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/dashboard/placeholder-page";

export const metadata: Metadata = { title: "Widget" };

export default function Page() {
  return (
    <PlaceholderPage
      href="/app/widget"
      phase={5}
      emptyTitle="Widget settings arrive soon"
      emptyText="Customise colours and the welcome message, then copy one line of code into your website."
    />
  );
}
