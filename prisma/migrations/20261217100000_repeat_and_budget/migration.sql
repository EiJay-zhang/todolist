-- AlterTable
ALTER TABLE "Todo" ADD COLUMN "repeat" TEXT NOT NULL DEFAULT 'none';

-- CreateTable
CREATE TABLE "LedgerBudget" (
    "id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "LedgerBudget_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LedgerBudget_userId_category_key" ON "LedgerBudget"("userId", "category");

-- CreateIndex
CREATE INDEX "LedgerBudget_userId_idx" ON "LedgerBudget"("userId");

-- AddForeignKey
ALTER TABLE "LedgerBudget" ADD CONSTRAINT "LedgerBudget_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
