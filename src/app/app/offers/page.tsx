import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Percent, Plus } from "lucide-react";
import { EmptyState } from "@/components/dashboard/empty-state";
import { getNavItem } from "@/components/dashboard/nav";
import { PageHeader } from "@/components/dashboard/page-header";
import { PageSkeleton } from "@/components/dashboard/page-skeleton";
import { Button } from "@/components/ui/button";
import { requireStoreForData } from "@/server/dal";
import { listOffers } from "@/server/repositories/offers";
import { OffersList } from "./offers-list";

export const metadata: Metadata = { title: "Offers" };

export default function OffersPage() {
  const nav = getNavItem("/app/offers");
  return (
    <div className="space-y-6">
      <PageHeader
        title={nav.title}
        description={nav.description}
        actions={
          <Button asChild>
            <Link href="/app/offers/new">
              <Plus aria-hidden /> Create offer
            </Link>
          </Button>
        }
      />
      <p className="text-sm text-muted-foreground">
        Offers don&apos;t stack: when several apply, the assistant uses the one that saves the
        customer the most.
      </p>
      <Suspense fallback={<PageSkeleton />}>
        <OffersContent />
      </Suspense>
    </div>
  );
}

async function OffersContent() {
  const { store } = await requireStoreForData();
  const offers = await listOffers(store.id);
  if (offers.length === 0) {
    return (
      <EmptyState
        icon={Percent}
        title="No offers yet"
        description="Bulk discounts are what customers ask about most. Create a percentage, bulk-tier or combo offer."
        action={
          <Button asChild>
            <Link href="/app/offers/new">
              <Plus aria-hidden /> Create your first offer
            </Link>
          </Button>
        }
      />
    );
  }
  return <OffersList offers={offers} now={new Date().toISOString()} />;
}
