-- CreateEnum
CREATE TYPE "HabitFrequency" AS ENUM ('DAYS', 'WEEKLY', 'INTERVAL');

-- AlterTable
ALTER TABLE "Habit" ADD COLUMN     "durationDays" INTEGER,
ADD COLUMN     "startOn" DATE,
ADD COLUMN     "step" DOUBLE PRECISION NOT NULL DEFAULT 1,
ADD COLUMN     "unit" TEXT;

-- 이미 만든 습관은 만든 날부터 시작한 것으로 한다. 어제로 체크했으면 그날부터
UPDATE "Habit" SET "startOn" = LEAST(
  ("createdAt" AT TIME ZONE 'Asia/Seoul')::date,
  (SELECT MIN("date") FROM "HabitLog" WHERE "habitId" = "Habit"."id")
);
ALTER TABLE "Habit" ALTER COLUMN "startOn" SET NOT NULL;

-- AlterTable
ALTER TABLE "HabitLog" ADD COLUMN     "amount" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "HabitTarget" ADD COLUMN     "dailyAmount" DOUBLE PRECISION,
ADD COLUMN     "frequency" "HabitFrequency" NOT NULL DEFAULT 'WEEKLY',
ADD COLUMN     "intervalDays" INTEGER,
ADD COLUMN     "weekdays" INTEGER[];

-- 지금까지는 주간 횟수만 있었다. 정하지 않았던 것은 가장 가벼운 주 1회로 한다
UPDATE "HabitTarget" SET "weeklyCount" = COALESCE("weeklyCount", 1), "weekdays" = '{}';
ALTER TABLE "HabitTarget" ALTER COLUMN "frequency" DROP DEFAULT;
