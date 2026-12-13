import type { Metadata } from "next";
import { Suspense } from "react";
import { getNavItem } from "@/components/dashboard/nav";
import { PageHeader } from "@/components/dashboard/page-header";
import { PageSkeleton } from "@/components/dashboard/page-skeleton";
import { toLanguage } from "@/core/widget/schema";
import { requireStoreForData } from "@/server/dal";
import { getWidgetSetup } from "@/server/repositories/stores";
import { appOrigin } from "@/server/widget";
import { InstallCard } from "./install-card";
import { WidgetForm } from "./widget-form";

export const metadata: Metadata = { title: "Widget" };

export default function WidgetPage() {
  const nav = getNavItem("/app/widget");
  return (
    <div className="space-y-6">
      <PageHeader title={nav.title} description={nav.description} />
      <Suspense fallback={<PageSkeleton />}>
        <WidgetContent />
      </Suspense>
    </div>
  );
}

async function WidgetContent() {
  const { store } = await requireStoreForData();
  const setup = await getWidgetSetup(store.id);
  return (
    <>
      <WidgetForm
        settings={setup.widgetSettings}
        allowedDomains={setup.allowedDomains}
        language={toLanguage(setup.defaultLanguage)}
      />
      <InstallCard
        origin={appOrigin()}
        publicKey={setup.publicKey}
        hasWebsite={setup.allowedDomains.length > 0}
      />
    </>
  );
}
