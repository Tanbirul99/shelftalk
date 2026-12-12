import { z } from "zod";

export const PRODUCT_STATUSES = ["ACTIVE", "DRAFT", "ARCHIVED"] as const;
export const SIZE_UNITS = ["G", "KG", "ML", "L", "PCS"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];
export type SizeUnit = (typeof SIZE_UNITS)[number];

const id = z.string().min(1).max(40);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional()
    .transform((v) => v ?? null);
const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v), "Enter a full URL starting with https://")
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional()
  .transform((v) => v ?? null);

/** Trimmed, de-duplicated (case-insensitive), non-empty words. */
const wordList = (max: number, label: string) =>
  z
    .array(z.string().trim().max(60))
    .transform((list) => {
      const seen = new Set<string>();
      return list.filter((w) => {
        const key = w.toLowerCase();
        if (!w || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    })
    .refine((list) => list.length <= max, `At most ${max} ${label}`);

const money = z
  .number()
  .int("Must be a whole number of paisa")
  .min(0, "Can't be negative")
  .max(100_000_000_00);

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(60, "At most 60 characters"),
});

export const variantSchema = z
  .object({
    id: id.optional(),
    name: z.string().trim().min(1, "Enter a size or name, e.g. 500 g").max(60),
    sku: z
      .string()
      .trim()
      .min(1, "Enter a SKU")
      .max(60)
      .regex(/^[A-Za-z0-9._-]+$/, "Letters, numbers, dot, dash and underscore only"),
    sizeValue: z.number().positive().max(1_000_000).nullable(),
    sizeUnit: z.enum(SIZE_UNITS).nullable(),
    priceMinor: money,
    compareAtMinor: money.nullable(),
    stockQty: z.number().int().min(0, "Can't be negative").max(1_000_000),
    trackStock: z.boolean(),
    lowStockAt: z.number().int().min(0).max(1_000_000),
    isDefault: z.boolean(),
  })
  .refine((v) => v.compareAtMinor === null || v.compareAtMinor > v.priceMinor, {
    message: "Compare-at price must be higher than the price",
    path: ["compareAtMinor"],
  })
  .refine((v) => (v.sizeValue === null) === (v.sizeUnit === null), {
    message: "Give both a size and a unit, or neither",
    path: ["sizeUnit"],
  });

export const productSchema = z
  .object({
    name: z.string().trim().min(2, "At least 2 characters").max(120),
    brand: optionalText(80),
    categoryId: id.nullable(),
    description: optionalText(5000),
    ingredients: optionalText(2000),
    shelfLife: optionalText(80),
    imageUrl: optionalUrl,
    productUrl: optionalUrl,
    aliases: wordList(20, "aliases"),
    tags: wordList(20, "tags"),
    featured: z.boolean(),
    status: z.enum(PRODUCT_STATUSES),
    variants: z
      .array(variantSchema)
      .min(1, "Add at least one variant")
      .max(30, "At most 30 variants"),
    alternativeIds: z.array(id).max(5, "At most 5 alternatives"),
  })
  .superRefine((p, ctx) => {
    const defaults = p.variants.filter((v) => v.isDefault).length;
    if (defaults !== 1) {
      ctx.addIssue({
        code: "custom",
        path: ["variants"],
        message: "Mark exactly one variant as the default",
      });
    }
    const skus = new Set<string>();
    p.variants.forEach((v, i) => {
      const key = v.sku.toLowerCase();
      if (skus.has(key))
        ctx.addIssue({
          code: "custom",
          path: ["variants", i, "sku"],
          message: "SKU is used twice",
        });
      skus.add(key);
    });
  });

export type ProductInput = z.input<typeof productSchema>;
export type ProductData = z.output<typeof productSchema>;
export type VariantData = z.output<typeof variantSchema>;

export const inlineVariantSchema = z
  .object({
    priceMinor: money.optional(),
    stockQty: z.number().int().min(0, "Can't be negative").max(1_000_000).optional(),
  })
  .refine((v) => v.priceMinor !== undefined || v.stockQty !== undefined, "Nothing to update");

export type StockState = "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK" | "NOT_TRACKED";

export function stockState(v: {
  trackStock: boolean;
  stockQty: number;
  lowStockAt: number;
}): StockState {
  if (!v.trackStock) return "NOT_TRACKED";
  if (v.stockQty <= 0) return "OUT_OF_STOCK";
  if (v.stockQty <= v.lowStockAt) return "LOW_STOCK";
  return "IN_STOCK";
}
