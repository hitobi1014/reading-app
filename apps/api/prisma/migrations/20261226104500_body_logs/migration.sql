-- AlterEnum
ALTER TYPE "ActivityType" ADD VALUE 'BODY_LOG';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "GoalMeasure" ADD VALUE 'WEIGHT';
ALTER TYPE "GoalMeasure" ADD VALUE 'MUSCLE';
ALTER TYPE "GoalMeasure" ADD VALUE 'FAT_PERCENT';
ALTER TYPE "GoalMeasure" ADD VALUE 'WAIST';

-- CreateTable
CREATE TABLE "BodyLog" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "weight" DOUBLE PRECISION,
    "muscle" DOUBLE PRECISION,
    "fatPercent" DOUBLE PRECISION,
    "waist" DOUBLE PRECISION,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BodyLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BodyLog_userId_date_key" ON "BodyLog"("userId", "date");

-- AddForeignKey
ALTER TABLE "BodyLog" ADD CONSTRAINT "BodyLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "BodyLog" ENABLE ROW LEVEL SECURITY;
