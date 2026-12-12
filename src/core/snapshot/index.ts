/**
 * Everything the assistant knows about one store, as plain data. The server builds it from
 * the database (cached per contentVersion); the eval builds it from the seed data. The engine
 * never touches the database, so the same answers come out in both places.
 */
import type { SizeUnit } from "@/core/catalog/schema";
import type { ZoneRule } from "@/core/delivery/quote";
import type { PolicyType } from "@/core/knowledge/schema";
import type { OfferRule } from "@/core/pricing";

export type SnapshotVariant = {
  id: string;
  name: string;
  sizeValue: number | null;
  sizeUnit: SizeUnit | null;
  priceMinor: number;
  compareAtMinor: number | null;
  stockQty: number;
  trackStock: boolean;
  lowStockAt: number;
  isDefault: boolean;
};

export type SnapshotProduct = {
  id: string;
  name: string;
  categoryId: string | null;
  brand: string | null;
  description: string | null;
  ingredients: string | null;
  shelfLife: string | null;
  imageUrl: string | null;
  productUrl: string | null;
  aliases: readonly string[];
  tags: readonly string[];
  featured: boolean;
  /** Only ACTIVE products are included. */
  variants: readonly SnapshotVariant[];
  alternativeIds: readonly string[];
};

export type StoreSnapshot = {
  store: {
    id: string;
    name: string;
    phone: string | null;
    whatsapp: string | null;
    currency: string;
  };
  /** Bumps whenever store content changes; used as the cache key for indexes. */
  version: number;
  categories: readonly { id: string; name: string }[];
  products: readonly SnapshotProduct[];
  /** Active offers (validity dates are checked at answer time). */
  offers: readonly OfferRule[];
  zones: readonly ZoneRule[];
  /** Published only. */
  faqs: readonly { id: string; title: string; content: string; altQuestions: readonly string[] }[];
  policies: readonly { id: string; policyType: PolicyType; title: string; content: string }[];
};
