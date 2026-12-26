-- AlterTable
ALTER TABLE "Book" ADD COLUMN "bestYear" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "Book_userId_bestYear_key" ON "Book"("userId", "bestYear");
