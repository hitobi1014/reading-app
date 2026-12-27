-- AlterTable
ALTER TABLE "Task" ADD COLUMN     "isReminded" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "time" TEXT;

-- CreateIndex
CREATE INDEX "Task_date_time_idx" ON "Task"("date", "time");
