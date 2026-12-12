"use server";

import { z } from "zod";
import { zoneSchema } from "@/core/delivery/schema";
import { idSchema, storeAction } from "@/server/action-result";
import * as zones from "@/server/repositories/delivery-zones";

export async function createZoneAction(input: unknown) {
  return storeAction(zoneSchema, input, (storeId, data) => zones.createZone(storeId, data));
}

export async function updateZoneAction(id: string, input: unknown) {
  return storeAction(zoneSchema, input, (storeId, data) =>
    zones.updateZone(storeId, idSchema.parse(id), data),
  );
}

export async function deleteZoneAction(id: string) {
  return storeAction(idSchema, id, (storeId, zoneId) => zones.deleteZone(storeId, zoneId));
}

export async function applyPresetAction() {
  return storeAction(z.undefined(), undefined, (storeId) => zones.applyBangladeshPreset(storeId));
}
