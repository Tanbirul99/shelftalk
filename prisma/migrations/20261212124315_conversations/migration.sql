-- CreateEnum
CREATE TYPE "ConversationStatus" AS ENUM ('OPEN', 'ANSWERED', 'UNRESOLVED', 'ESCALATED', 'CLOSED');

-- CreateEnum
CREATE TYPE "MessageRole" AS ENUM ('CUSTOMER', 'BOT');

-- CreateEnum
CREATE TYPE "MessageOutcome" AS ENUM ('ANSWERED', 'CLARIFY', 'NOT_FOUND', 'FALLBACK', 'ESCALATION', 'REFUSED');

-- CreateTable
CREATE TABLE "conversation" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "visitorId" VARCHAR(64) NOT NULL,
    "status" "ConversationStatus" NOT NULL DEFAULT 'OPEN',
    "state" JSONB NOT NULL DEFAULT '{}',
    "isTest" BOOLEAN NOT NULL DEFAULT false,
    "language" VARCHAR(5) NOT NULL DEFAULT 'en',
    "messageCount" INTEGER NOT NULL DEFAULT 0,
    "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "conversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "message" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "role" "MessageRole" NOT NULL,
    "content" TEXT NOT NULL,
    "intent" VARCHAR(32),
    "outcome" "MessageOutcome",
    "cards" JSONB,
    "trace" JSONB,
    "usedAi" BOOLEAN NOT NULL DEFAULT false,
    "latencyMs" INTEGER,
    "feedback" SMALLINT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_mention" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "productId" TEXT,
    "variantId" TEXT,
    "productName" VARCHAR(120) NOT NULL,
    "wasInStock" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_mention_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "conversation_storeId_lastMessageAt_idx" ON "conversation"("storeId", "lastMessageAt" DESC);

-- CreateIndex
CREATE INDEX "conversation_storeId_status_idx" ON "conversation"("storeId", "status");

-- CreateIndex
CREATE INDEX "conversation_storeId_visitorId_idx" ON "conversation"("storeId", "visitorId");

-- CreateIndex
CREATE INDEX "message_conversationId_createdAt_idx" ON "message"("conversationId", "createdAt");

-- CreateIndex
CREATE INDEX "message_storeId_createdAt_idx" ON "message"("storeId", "createdAt");

-- CreateIndex
CREATE INDEX "message_storeId_intent_idx" ON "message"("storeId", "intent");

-- CreateIndex
CREATE INDEX "product_mention_storeId_createdAt_idx" ON "product_mention"("storeId", "createdAt");

-- CreateIndex
CREATE INDEX "product_mention_storeId_productId_idx" ON "product_mention"("storeId", "productId");

-- CreateIndex
CREATE INDEX "product_mention_messageId_idx" ON "product_mention"("messageId");

-- AddForeignKey
ALTER TABLE "conversation" ADD CONSTRAINT "conversation_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message" ADD CONSTRAINT "message_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message" ADD CONSTRAINT "message_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_mention" ADD CONSTRAINT "product_mention_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_mention" ADD CONSTRAINT "product_mention_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "message"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_mention" ADD CONSTRAINT "product_mention_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_mention" ADD CONSTRAINT "product_mention_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
