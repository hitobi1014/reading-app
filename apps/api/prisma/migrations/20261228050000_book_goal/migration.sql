-- AlterTable
ALTER TABLE "Book" ADD COLUMN     "goalId" UUID;

-- AddForeignKey
ALTER TABLE "Book" ADD CONSTRAINT "Book_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "Goal"("id") ON DELETE SET NULL ON UPDATE CASCADE;
