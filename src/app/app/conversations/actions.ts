"use server";

import { z } from "zod";
import { idSchema, storeAction } from "@/server/action-result";
import { setResolved } from "@/server/repositories/inbox";

export async function setResolvedAction(id: string, resolved: boolean) {
  return storeAction(
    z.object({ id: idSchema, resolved: z.boolean() }),
    { id, resolved },
    (storeId, data) => setResolved(storeId, data.id, data.resolved),
  );
}
