-- AlterTable
ALTER TABLE "User" ADD COLUMN     "isGuideHidden" BOOLEAN NOT NULL DEFAULT false;

-- 이미 네 가지를 다 해 본 사람에게는 시작하기 안내를 보여 주지 않는다
UPDATE "User" SET "isGuideHidden" = true
WHERE EXISTS (SELECT 1 FROM "Task" WHERE "userId" = "User"."id")
  AND (EXISTS (SELECT 1 FROM "Goal" WHERE "userId" = "User"."id")
    OR EXISTS (SELECT 1 FROM "Habit" WHERE "userId" = "User"."id" AND NOT "isReading"))
  AND EXISTS (SELECT 1 FROM "Book" WHERE "userId" = "User"."id")
  AND EXISTS (SELECT 1 FROM "PushDevice" WHERE "userId" = "User"."id");
