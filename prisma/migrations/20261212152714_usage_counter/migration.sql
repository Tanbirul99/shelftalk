-- CreateTable
CREATE TABLE "usage_counter" (
    "key" VARCHAR(100) NOT NULL,
    "windowStart" TIMESTAMP(3) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "usage_counter_pkey" PRIMARY KEY ("key","windowStart")
);

-- CreateIndex
CREATE INDEX "usage_counter_windowStart_idx" ON "usage_counter"("windowStart");
