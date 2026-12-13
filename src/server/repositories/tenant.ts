import type { Prisma } from "@/generated/prisma/client";

/**
 * Shared helpers for tenant-scoped repositories.
 * Rule: every query filters by storeId, and every ID that comes from the client is
 * checked to belong to the same store before it is linked to anything.
 */

export type Tx = Prisma.TransactionClient;

export class NotFoundError extends Error {
  constructor(what: string) {
    super(`${what} not found`);
    this.name = "NotFoundError";
  }
}

/** A business rule failed (e.g. a district already in another zone). Message is user-facing. */
export class RuleError extends Error {
  constructor(
    message: string,
    readonly field?: string,
  ) {
    super(message);
    this.name = "RuleError";
  }
}

/**
 * Text to search for, with the LIKE wildcards % and _ taken literally.
 * Prisma's `contains` doesn't do this itself.
 */
export const literal = (text: string) => text.replace(/[\\%_]/g, (c) => "\\" + c);

/** Invalidates the store's search index cache (Phase 3) after any content change. */
export async function bumpContentVersion(tx: Tx, storeId: string): Promise<void> {
  await tx.store.update({ where: { id: storeId }, data: { contentVersion: { increment: 1 } } });
}

type OwnedModel = "category" | "product" | "productVariant";

/** Throws unless every id exists in this store. */
export async function assertOwned(
  tx: Tx,
  model: OwnedModel,
  storeId: string,
  ids: readonly string[],
) {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return;
  const where = { id: { in: unique }, storeId };
  const count =
    model === "category"
      ? await tx.category.count({ where })
      : model === "product"
        ? await tx.product.count({ where })
        : await tx.productVariant.count({ where });
  if (count !== unique.length) {
    throw new NotFoundError(
      model === "productVariant" ? "Product size" : model === "category" ? "Category" : "Product",
    );
  }
}

/** Prisma unique-constraint violation (P2002), e.g. duplicate SKU or category name. */
export function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}
