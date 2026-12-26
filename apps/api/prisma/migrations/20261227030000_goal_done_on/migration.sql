-- AlterTable
ALTER TABLE "Goal" ADD COLUMN     "doneOn" DATE;

-- 이미 완료한 프로젝트는 마지막으로 활동한 날을 완료한 날로 본다
UPDATE "Goal" SET "doneOn" = (SELECT max("date") FROM "ActivityEvent" WHERE "goalId" = "Goal"."id") WHERE "status" = 'DONE';
