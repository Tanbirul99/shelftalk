"use server";

import { createStoreSchema } from "@/core/store/schema";
import { storeAction } from "@/server/action-result";
import { updateStoreProfile } from "@/server/repositories/stores";

export async function saveStoreProfileAction(input: unknown) {
  return storeAction(createStoreSchema, input, updateStoreProfile);
}
