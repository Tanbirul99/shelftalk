"use server";

import { z } from "zod";
import { faqSchema, policySchema } from "@/core/knowledge/schema";
import { idSchema, storeAction } from "@/server/action-result";
import * as knowledge from "@/server/repositories/knowledge";

export async function saveFaqAction(id: string | null, input: unknown) {
  return storeAction(faqSchema, input, async (storeId, data) => {
    if (id) await knowledge.updateFaq(storeId, idSchema.parse(id), data);
    else await knowledge.createFaq(storeId, data);
  });
}

export async function savePolicyAction(id: string | null, input: unknown) {
  return storeAction(policySchema, input, (storeId, data) =>
    knowledge.savePolicy(storeId, id ? idSchema.parse(id) : null, data),
  );
}

export async function setPublishedAction(id: string, published: boolean) {
  return storeAction(z.boolean(), published, (storeId, value) =>
    knowledge.setKnowledgePublished(storeId, idSchema.parse(id), value),
  );
}

export async function deleteKnowledgeAction(id: string) {
  return storeAction(idSchema, id, (storeId, entryId) =>
    knowledge.deleteKnowledge(storeId, entryId),
  );
}
