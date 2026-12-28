-- CreateEnum
CREATE TYPE "BodyPurpose" AS ENUM ('CUT', 'LEAN', 'BULK');

-- AlterEnum
ALTER TYPE "GoalMeasure" ADD VALUE 'FAT_MASS';

-- AlterTable
ALTER TABLE "BodyLog" ADD COLUMN     "fatMass" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "Goal" ADD COLUMN     "bodyPurpose" "BodyPurpose";
