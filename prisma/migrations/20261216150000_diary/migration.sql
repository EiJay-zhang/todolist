-- CreateTable
CREATE TABLE "Diary" (
    "id" TEXT NOT NULL,
    "mood" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "Diary_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Diary_userId_idx" ON "Diary"("userId");

-- AddForeignKey
ALTER TABLE "Diary" ADD CONSTRAINT "Diary_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Copy existing mood notes into diary entries
INSERT INTO "Diary" ("id", "mood", "date", "body", "createdAt", "updatedAt", "userId")
SELECT "id", "mood", "date", "note", "createdAt", "updatedAt", "userId" FROM "Mood";

-- DropTable
DROP TABLE "Mood";
