import type { Metadata, Viewport } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { WidgetChat } from "@/components/widget/widget-chat";
import { WIDGET_STRINGS } from "@/core/widget/strings";
import { findStoreByKey } from "@/server/repositories/stores";
import { publicConfig } from "@/server/widget";

/** The chat inside the widget's iframe. src/proxy.ts decides which websites may show it. */
export const metadata: Metadata = { title: "Chat", robots: { index: false } };
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function EmbedPage({ params }: PageProps<"/embed/[key]">) {
  return (
    <main className="h-dvh overflow-hidden">
      <Suspense>
        <StoreChat params={params} />
      </Suspense>
    </main>
  );
}

async function StoreChat({ params }: Pick<PageProps<"/embed/[key]">, "params">) {
  const { key } = await params;
  await io();
  const store = await findStoreByKey(key);
  if (!store) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-1 p-6 text-center text-sm text-muted-foreground">
        <p>{WIDGET_STRINGS.en.unavailable}</p>
        <p lang="bn">{WIDGET_STRINGS.bn.unavailable}</p>
      </div>
    );
  }
  return <WidgetChat config={publicConfig(store)} />;
}
