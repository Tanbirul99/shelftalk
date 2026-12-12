import type { Metadata } from "next";
import { Suspense } from "react";
import { getNavItem } from "@/components/dashboard/nav";
import { PageHeader } from "@/components/dashboard/page-header";
import { PageSkeleton } from "@/components/dashboard/page-skeleton";
import { requireStoreForData } from "@/server/dal";
import { listZones } from "@/server/repositories/delivery-zones";
import { DeliveryManager } from "./delivery-manager";

export const metadata: Metadata = { title: "Delivery" };

export default function DeliveryPage() {
  const nav = getNavItem("/app/delivery");
  return (
    <div className="space-y-6">
      <PageHeader title={nav.title} description={nav.description} />
      <Suspense fallback={<PageSkeleton />}>
        <DeliveryContent />
      </Suspense>
    </div>
  );
}

async function DeliveryContent() {
  const { store } = await requireStoreForData();
  const zones = await listZones(store.id);
  return <DeliveryManager zones={zones} />;
}
