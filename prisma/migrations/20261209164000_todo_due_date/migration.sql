-- AlterTable
ALTER TABLE "Todo" ADD COLUMN     "dueDate" DATE;

-- CreateIndex
CREATE INDEX "Todo_userId_dueDate_idx" ON "Todo"("userId", "dueDate");
