-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('ACTIVE', 'DRAFT', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "SizeUnit" AS ENUM ('G', 'KG', 'ML', 'L', 'PCS');

-- CreateEnum
CREATE TYPE "OfferType" AS ENUM ('PERCENT', 'BULK_TIER', 'BUNDLE');

-- CreateEnum
CREATE TYPE "OfferScope" AS ENUM ('ALL', 'CATEGORY', 'PRODUCT', 'VARIANT');

-- CreateEnum
CREATE TYPE "KnowledgeKind" AS ENUM ('FAQ', 'POLICY');

-- CreateEnum
CREATE TYPE "PolicyType" AS ENUM ('RETURN', 'DELIVERY', 'PAYMENT', 'HOW_TO_ORDER', 'ORDER_TRACKING', 'ABOUT');

-- CreateTable
CREATE TABLE "category" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "categoryId" TEXT,
    "name" VARCHAR(120) NOT NULL,
    "brand" VARCHAR(80),
    "description" TEXT,
    "ingredients" TEXT,
    "shelfLife" VARCHAR(80),
    "imageUrl" TEXT,
    "productUrl" TEXT,
    "aliases" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "status" "ProductStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_variant" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "sku" VARCHAR(60) NOT NULL,
    "sizeValue" DOUBLE PRECISION,
    "sizeUnit" "SizeUnit",
    "priceMinor" INTEGER NOT NULL,
    "compareAtMinor" INTEGER,
    "stockQty" INTEGER NOT NULL DEFAULT 0,
    "trackStock" BOOLEAN NOT NULL DEFAULT true,
    "lowStockAt" INTEGER NOT NULL DEFAULT 5,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_variant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_alternative" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "alternativeId" TEXT NOT NULL,

    CONSTRAINT "product_alternative_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "offer" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "type" "OfferType" NOT NULL,
    "percentBps" INTEGER,
    "tiers" JSONB,
    "bundlePriceMinor" INTEGER,
    "conditions" VARCHAR(300),
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "offer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "offer_item" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "offerId" TEXT NOT NULL,
    "scope" "OfferScope" NOT NULL,
    "categoryId" TEXT,
    "productId" TEXT,
    "variantId" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "offer_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery_zone" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "districts" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "chargeMinor" INTEGER NOT NULL,
    "freeAboveMinor" INTEGER,
    "minDays" INTEGER NOT NULL,
    "maxDays" INTEGER NOT NULL,
    "cod" BOOLEAN NOT NULL DEFAULT true,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "delivery_zone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "knowledge_entry" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "kind" "KnowledgeKind" NOT NULL,
    "policyType" "PolicyType",
    "title" VARCHAR(200) NOT NULL,
    "content" TEXT NOT NULL,
    "altQuestions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "published" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "knowledge_entry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "category_storeId_sortOrder_idx" ON "category"("storeId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "category_storeId_name_key" ON "category"("storeId", "name");

-- CreateIndex
CREATE INDEX "product_storeId_status_idx" ON "product"("storeId", "status");

-- CreateIndex
CREATE INDEX "product_storeId_categoryId_idx" ON "product"("storeId", "categoryId");

-- CreateIndex
CREATE INDEX "product_variant_productId_idx" ON "product_variant"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "product_variant_storeId_sku_key" ON "product_variant"("storeId", "sku");

-- CreateIndex
CREATE INDEX "product_alternative_storeId_idx" ON "product_alternative"("storeId");

-- CreateIndex
CREATE UNIQUE INDEX "product_alternative_productId_alternativeId_key" ON "product_alternative"("productId", "alternativeId");

-- CreateIndex
CREATE INDEX "offer_storeId_isActive_idx" ON "offer"("storeId", "isActive");

-- CreateIndex
CREATE INDEX "offer_item_offerId_idx" ON "offer_item"("offerId");

-- CreateIndex
CREATE INDEX "offer_item_storeId_productId_idx" ON "offer_item"("storeId", "productId");

-- CreateIndex
CREATE INDEX "offer_item_storeId_variantId_idx" ON "offer_item"("storeId", "variantId");

-- CreateIndex
CREATE INDEX "offer_item_storeId_categoryId_idx" ON "offer_item"("storeId", "categoryId");

-- CreateIndex
CREATE INDEX "delivery_zone_storeId_idx" ON "delivery_zone"("storeId");

-- CreateIndex
CREATE INDEX "knowledge_entry_storeId_kind_published_idx" ON "knowledge_entry"("storeId", "kind", "published");

-- AddForeignKey
ALTER TABLE "category" ADD CONSTRAINT "category_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_variant" ADD CONSTRAINT "product_variant_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_variant" ADD CONSTRAINT "product_variant_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_alternative" ADD CONSTRAINT "product_alternative_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_alternative" ADD CONSTRAINT "product_alternative_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_alternative" ADD CONSTRAINT "product_alternative_alternativeId_fkey" FOREIGN KEY ("alternativeId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offer" ADD CONSTRAINT "offer_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offer_item" ADD CONSTRAINT "offer_item_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offer_item" ADD CONSTRAINT "offer_item_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "offer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offer_item" ADD CONSTRAINT "offer_item_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "category"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offer_item" ADD CONSTRAINT "offer_item_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offer_item" ADD CONSTRAINT "offer_item_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_zone" ADD CONSTRAINT "delivery_zone_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knowledge_entry" ADD CONSTRAINT "knowledge_entry_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "store"("id") ON DELETE CASCADE ON UPDATE CASCADE;
