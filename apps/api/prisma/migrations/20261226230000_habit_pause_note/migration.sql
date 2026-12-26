-- AlterTable
ALTER TABLE "HabitLog" ADD COLUMN     "note" TEXT;

-- AlterTable
ALTER TABLE "HabitTarget" ADD COLUMN     "isPaused" BOOLEAN NOT NULL DEFAULT false;
