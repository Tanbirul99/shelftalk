-- Rules Prisma's schema language can't express. Kept in SQL so the database
-- enforces them even if application code has a bug.

-- Variants: money and stock are never negative; compare-at must be higher than price.
ALTER TABLE "product_variant"
  ADD CONSTRAINT "product_variant_price_nonneg" CHECK ("priceMinor" >= 0),
  ADD CONSTRAINT "product_variant_compare_at_gt_price" CHECK ("compareAtMinor" IS NULL OR "compareAtMinor" > "priceMinor"),
  ADD CONSTRAINT "product_variant_stock_nonneg" CHECK ("stockQty" >= 0),
  ADD CONSTRAINT "product_variant_low_stock_nonneg" CHECK ("lowStockAt" >= 0);

-- Exactly one default variant per product (at most one enforced here; "at least one" in code).
CREATE UNIQUE INDEX "product_variant_one_default" ON "product_variant" ("productId") WHERE "isDefault";

-- A product can't be its own alternative.
ALTER TABLE "product_alternative"
  ADD CONSTRAINT "product_alternative_not_self" CHECK ("productId" <> "alternativeId");

-- Offers: type-specific fields and a valid date range.
ALTER TABLE "offer"
  ADD CONSTRAINT "offer_percent_range" CHECK ("percentBps" IS NULL OR ("percentBps" BETWEEN 1 AND 9000)),
  ADD CONSTRAINT "offer_percent_required" CHECK ("type" <> 'PERCENT' OR "percentBps" IS NOT NULL),
  ADD CONSTRAINT "offer_tiers_required" CHECK ("type" <> 'BULK_TIER' OR "tiers" IS NOT NULL),
  ADD CONSTRAINT "offer_bundle_price_required" CHECK ("type" <> 'BUNDLE' OR ("bundlePriceMinor" IS NOT NULL AND "bundlePriceMinor" >= 0)),
  ADD CONSTRAINT "offer_dates_order" CHECK ("startsAt" IS NULL OR "endsAt" IS NULL OR "endsAt" > "startsAt");

-- Offer items: exactly the foreign key that matches the scope is set.
ALTER TABLE "offer_item"
  ADD CONSTRAINT "offer_item_scope_fk" CHECK (
    ("scope" = 'ALL'      AND "categoryId" IS NULL     AND "productId" IS NULL     AND "variantId" IS NULL) OR
    ("scope" = 'CATEGORY' AND "categoryId" IS NOT NULL AND "productId" IS NULL     AND "variantId" IS NULL) OR
    ("scope" = 'PRODUCT'  AND "categoryId" IS NULL     AND "productId" IS NOT NULL AND "variantId" IS NULL) OR
    ("scope" = 'VARIANT'  AND "categoryId" IS NULL     AND "productId" IS NULL     AND "variantId" IS NOT NULL)
  ),
  ADD CONSTRAINT "offer_item_quantity_pos" CHECK ("quantity" >= 1);

-- Delivery zones: sane charges and day ranges; one default zone per store.
ALTER TABLE "delivery_zone"
  ADD CONSTRAINT "delivery_zone_charge_nonneg" CHECK ("chargeMinor" >= 0),
  ADD CONSTRAINT "delivery_zone_free_above_nonneg" CHECK ("freeAboveMinor" IS NULL OR "freeAboveMinor" >= 0),
  ADD CONSTRAINT "delivery_zone_days" CHECK ("minDays" >= 0 AND "minDays" <= "maxDays");
CREATE UNIQUE INDEX "delivery_zone_one_default" ON "delivery_zone" ("storeId") WHERE "isDefault";

-- Knowledge: policies need a type, FAQs must not have one; one published page per policy type.
ALTER TABLE "knowledge_entry"
  ADD CONSTRAINT "knowledge_entry_policy_type" CHECK (("kind" = 'POLICY') = ("policyType" IS NOT NULL));
CREATE UNIQUE INDEX "knowledge_entry_one_published_policy" ON "knowledge_entry" ("storeId", "policyType") WHERE "kind" = 'POLICY' AND "published";
