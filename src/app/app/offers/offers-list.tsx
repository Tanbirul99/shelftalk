"use client";

import Link from "next/link";
import { useTransition } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { offerStatus, type OfferStatus } from "@/core/offers/schema";
import { formatDhakaDate } from "@/core/time/dhaka";
import { ConfirmDelete } from "@/components/dashboard/confirm-delete";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { OfferListItem } from "@/server/repositories/offers";
import { deleteOfferAction, setOfferActiveAction } from "./actions";
import { appliesToSummary, discountSummary, OFFER_TYPE_LABEL } from "./offer-summary";

const STATUS: Record<OfferStatus, { label: string; className: string }> = {
  ACTIVE: { label: "Active", className: "bg-success/10 text-success" },
  SCHEDULED: { label: "Scheduled", className: "bg-info/10 text-info" },
  EXPIRED: { label: "Expired", className: "bg-muted text-muted-foreground" },
  OFF: { label: "Off", className: "bg-muted text-muted-foreground" },
};

export function OffersList({ offers, now }: { offers: OfferListItem[]; now: string }) {
  const nowDate = new Date(now);
  return (
    <ul className="grid gap-3">
      {offers.map((offer) => {
        const status = STATUS[offerStatus(offer, nowDate)];
        return (
          <li
            key={offer.id}
            className="flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/app/offers/${offer.id}`} className="font-medium hover:underline">
                  {offer.name}
                </Link>
                <Badge variant="outline">{OFFER_TYPE_LABEL[offer.type]}</Badge>
                <Badge variant="secondary" className={cn("border-transparent", status.className)}>
                  {status.label}
                </Badge>
              </div>
              <p className="text-sm">
                <span className="font-medium text-offer">{discountSummary(offer)}</span>
                <span className="text-muted-foreground"> · {appliesToSummary(offer)}</span>
              </p>
              {(offer.startsAt || offer.endsAt) && (
                <p className="text-xs text-muted-foreground">
                  {offer.startsAt ? `From ${formatDhakaDate(offer.startsAt)}` : "Now"}
                  {offer.endsAt
                    ? ` until ${formatDhakaDate(new Date(offer.endsAt.getTime() - 1))}`
                    : ", no end date"}
                </p>
              )}
            </div>
            <div className="flex items-center gap-1">
              <ActiveToggle id={offer.id} name={offer.name} active={offer.isActive} />
              <Button asChild variant="ghost" size="icon-sm" aria-label={`Edit ${offer.name}`}>
                <Link href={`/app/offers/${offer.id}`}>
                  <Pencil />
                </Link>
              </Button>
              <ConfirmDelete
                trigger={
                  <Button variant="ghost" size="icon-sm" aria-label={`Delete ${offer.name}`}>
                    <Trash2 />
                  </Button>
                }
                title={`Delete "${offer.name}"?`}
                description="The assistant stops quoting this offer immediately. Turn it off instead if you'll run it again."
                onConfirm={() => deleteOfferAction(offer.id)}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function ActiveToggle({ id, name, active }: { id: string; name: string; active: boolean }) {
  const [pending, startTransition] = useTransition();
  return (
    <Switch
      checked={active}
      disabled={pending}
      aria-label={`${name} is ${active ? "on" : "off"}`}
      onCheckedChange={(on) =>
        startTransition(async () => {
          const result = await setOfferActiveAction(id, on);
          if (result.ok) toast.success(on ? "Offer turned on" : "Offer turned off");
          else toast.error(result.error);
        })
      }
      className="mr-2"
    />
  );
}
