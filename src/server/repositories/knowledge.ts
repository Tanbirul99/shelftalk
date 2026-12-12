import type { FaqData, PolicyData } from "@/core/knowledge/schema";
import { db } from "@/server/db";
import { bumpContentVersion, isUniqueViolation, NotFoundError, RuleError } from "./tenant";

const entrySelect = {
  id: true,
  kind: true,
  policyType: true,
  title: true,
  content: true,
  altQuestions: true,
  published: true,
  updatedAt: true,
} as const;

export async function listKnowledge(storeId: string) {
  const entries = await db.knowledgeEntry.findMany({
    where: { storeId },
    orderBy: [{ createdAt: "asc" }],
    select: entrySelect,
  });
  return {
    faqs: entries.filter((e) => e.kind === "FAQ"),
    policies: entries.filter((e) => e.kind === "POLICY"),
  };
}

export type KnowledgeItem = Awaited<ReturnType<typeof listKnowledge>>["faqs"][number];

export async function createFaq(storeId: string, data: FaqData) {
  return db.$transaction(async (tx) => {
    const entry = await tx.knowledgeEntry.create({
      data: { storeId, kind: "FAQ", ...data },
      select: { id: true },
    });
    await bumpContentVersion(tx, storeId);
    return entry;
  });
}

export async function updateFaq(storeId: string, id: string, data: FaqData) {
  await db.$transaction(async (tx) => {
    const { count } = await tx.knowledgeEntry.updateMany({
      where: { id, storeId, kind: "FAQ" },
      data,
    });
    if (count === 0) throw new NotFoundError("FAQ");
    await bumpContentVersion(tx, storeId);
  });
}

/** One published page per policy type (DB partial unique index). */
export async function savePolicy(storeId: string, id: string | null, data: PolicyData) {
  try {
    await db.$transaction(async (tx) => {
      if (id) {
        const { count } = await tx.knowledgeEntry.updateMany({
          where: { id, storeId, kind: "POLICY" },
          data: { ...data, altQuestions: [] },
        });
        if (count === 0) throw new NotFoundError("Policy");
      } else {
        await tx.knowledgeEntry.create({ data: { storeId, kind: "POLICY", ...data } });
      }
      await bumpContentVersion(tx, storeId);
    });
  } catch (error) {
    if (isUniqueViolation(error))
      throw new RuleError("You already have a published page of this type", "policyType");
    throw error;
  }
}

export async function setKnowledgePublished(storeId: string, id: string, published: boolean) {
  try {
    await db.$transaction(async (tx) => {
      const { count } = await tx.knowledgeEntry.updateMany({
        where: { id, storeId },
        data: { published },
      });
      if (count === 0) throw new NotFoundError("Entry");
      await bumpContentVersion(tx, storeId);
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new RuleError("Another published page of this type exists");
    throw error;
  }
}

export async function deleteKnowledge(storeId: string, id: string) {
  await db.$transaction(async (tx) => {
    const { count } = await tx.knowledgeEntry.deleteMany({ where: { id, storeId } });
    if (count === 0) throw new NotFoundError("Entry");
    await bumpContentVersion(tx, storeId);
  });
}
