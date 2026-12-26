-- AlterTable
ALTER TABLE "Plan" ADD COLUMN     "change" TEXT,
ADD COLUMN     "good" TEXT,
ADD COLUMN     "reviewedAt" TIMESTAMPTZ(3);
