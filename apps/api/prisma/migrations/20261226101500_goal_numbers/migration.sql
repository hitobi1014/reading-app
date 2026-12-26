-- CreateEnum
CREATE TYPE "GoalMeasure" AS ENUM ('TASKS', 'NUMBER');

-- AlterEnum
ALTER TYPE "ActivityType" ADD VALUE 'GOAL_LOG';

-- AlterTable
ALTER TABLE "Goal" ADD COLUMN     "measure" "GoalMeasure" NOT NULL DEFAULT 'TASKS',
ADD COLUMN     "startValue" DOUBLE PRECISION,
ADD COLUMN     "targetValue" DOUBLE PRECISION,
ADD COLUMN     "unit" TEXT;

-- CreateTable
CREATE TABLE "GoalLog" (
    "id" UUID NOT NULL,
    "goalId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GoalLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GoalLog_goalId_date_key" ON "GoalLog"("goalId", "date");

-- AddForeignKey
ALTER TABLE "GoalLog" ADD CONSTRAINT "GoalLog_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "Goal"("id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "GoalLog" ENABLE ROW LEVEL SECURITY;
