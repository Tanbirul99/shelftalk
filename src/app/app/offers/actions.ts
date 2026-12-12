"use server";

import { z } from "zod";
import { offerSchema } from "@/core/offers/schema";
import { idSchema, storeAction } from "@/server/action-result";
import * as offers from "@/server/repositories/offers";

export async function createOfferAction(input: unknown) {
  return storeAction(offerSchema, input, (storeId, data) => offers.createOffer(storeId, data));
}

export async function updateOfferAction(id: string, input: unknown) {
  return storeAction(offerSchema, input, async (storeId, data) => {
    await offers.updateOffer(storeId, idSchema.parse(id), data);
    return { id };
  });
}

export async function setOfferActiveAction(id: string, isActive: boolean) {
  return storeAction(z.boolean(), isActive, (storeId, active) =>
    offers.setOfferActive(storeId, idSchema.parse(id), active),
  );
}

export async function deleteOfferAction(id: string) {
  return storeAction(idSchema, id, (storeId, offerId) => offers.deleteOffer(storeId, offerId));
}
