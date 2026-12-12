"use server";

import { z } from "zod";
import {
  categorySchema,
  inlineVariantSchema,
  PRODUCT_STATUSES,
  productSchema,
} from "@/core/catalog/schema";
import { idSchema, storeAction } from "@/server/action-result";
import * as categories from "@/server/repositories/categories";
import * as products from "@/server/repositories/products";

export async function createProductAction(input: unknown) {
  return storeAction(productSchema, input, (storeId, data) =>
    products.createProduct(storeId, data),
  );
}

export async function updateProductAction(id: string, input: unknown) {
  return storeAction(productSchema, input, async (storeId, data) => {
    await products.updateProduct(storeId, idSchema.parse(id), data);
    return { id };
  });
}

export async function updateVariantInlineAction(variantId: string, patch: unknown) {
  return storeAction(inlineVariantSchema, patch, (storeId, data) =>
    products.updateVariantInline(storeId, idSchema.parse(variantId), data),
  );
}

export async function setProductStatusAction(id: string, status: unknown) {
  return storeAction(z.enum(PRODUCT_STATUSES), status, (storeId, data) =>
    products.setProductStatus(storeId, idSchema.parse(id), data),
  );
}

export async function deleteProductAction(id: string) {
  return storeAction(idSchema, id, (storeId, productId) =>
    products.deleteProduct(storeId, productId),
  );
}

export async function createCategoryAction(input: unknown) {
  return storeAction(categorySchema, input, (storeId, data) =>
    categories.createCategory(storeId, data.name),
  );
}

export async function renameCategoryAction(id: string, input: unknown) {
  return storeAction(categorySchema, input, (storeId, data) =>
    categories.renameCategory(storeId, idSchema.parse(id), data.name),
  );
}

export async function deleteCategoryAction(id: string) {
  return storeAction(idSchema, id, (storeId, categoryId) =>
    categories.deleteCategory(storeId, categoryId),
  );
}
