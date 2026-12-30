-- AlterEnum
ALTER TYPE "GoalMeasure" ADD VALUE 'SUBGOALS';

-- AlterTable
ALTER TABLE "Goal" ADD COLUMN     "parentId" UUID;

-- CreateIndex
CREATE INDEX "Goal_parentId_idx" ON "Goal"("parentId");

-- AddForeignKey
ALTER TABLE "Goal" ADD CONSTRAINT "Goal_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Goal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

