-- DropIndex
DROP INDEX "Book_userId_isbn13_key";

-- AlterTable
ALTER TABLE "Book" ADD COLUMN "round" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "workId" UUID NOT NULL DEFAULT gen_random_uuid();

-- CreateIndex
CREATE UNIQUE INDEX "Book_userId_isbn13_round_key" ON "Book"("userId", "isbn13", "round");

-- CreateIndex
CREATE UNIQUE INDEX "Book_workId_round_key" ON "Book"("workId", "round");
