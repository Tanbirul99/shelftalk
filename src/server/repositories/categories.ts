import { db } from "@/server/db";
import { bumpContentVersion, isUniqueViolation, NotFoundError, RuleError } from "./tenant";

export async function listCategories(storeId: string) {
  return db.category.findMany({
    where: { storeId },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, sortOrder: true, _count: { select: { products: true } } },
  });
}

export async function createCategory(storeId: string, name: string) {
  try {
    return await db.$transaction(async (tx) => {
      const last = await tx.category.aggregate({ where: { storeId }, _max: { sortOrder: true } });
      const category = await tx.category.create({
        data: { storeId, name, sortOrder: (last._max.sortOrder ?? -1) + 1 },
        select: { id: true, name: true },
      });
      await bumpContentVersion(tx, storeId);
      return category;
    });
  } catch (error) {
    if (isUniqueViolation(error))
      throw new RuleError("A category with this name already exists", "name");
    throw error;
  }
}

export async function renameCategory(storeId: string, id: string, name: string) {
  try {
    await db.$transaction(async (tx) => {
      const { count } = await tx.category.updateMany({ where: { id, storeId }, data: { name } });
      if (count === 0) throw new NotFoundError("Category");
      await bumpContentVersion(tx, storeId);
    });
  } catch (error) {
    if (isUniqueViolation(error))
      throw new RuleError("A category with this name already exists", "name");
    throw error;
  }
}

/** Products in the category become uncategorised; offers scoped to it are removed with it. */
export async function deleteCategory(storeId: string, id: string) {
  await db.$transaction(async (tx) => {
    const { count } = await tx.category.deleteMany({ where: { id, storeId } });
    if (count === 0) throw new NotFoundError("Category");
    await bumpContentVersion(tx, storeId);
  });
}
