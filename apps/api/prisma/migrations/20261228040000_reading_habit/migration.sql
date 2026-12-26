-- AlterTable
ALTER TABLE "Habit" ADD COLUMN     "isReading" BOOLEAN NOT NULL DEFAULT false;

-- 이미 가입한 사람에게 독서 습관을 만들고, 지금까지의 독서 기록을 반영한다
INSERT INTO "Habit" ("id", "userId", "title", "isReading", "startOn")
SELECT gen_random_uuid(), "User"."id", '독서', true,
       COALESCE((SELECT MIN("date") FROM "ReadingLog" WHERE "userId" = "User"."id"), (now() AT TIME ZONE 'Asia/Seoul')::date)
FROM "User";

INSERT INTO "HabitTarget" ("id", "habitId", "weekStartOn", "frequency", "weekdays", "weeklyCount")
SELECT gen_random_uuid(), "id", date_trunc('week', "startOn")::date, 'WEEKLY', '{}', 3
FROM "Habit" WHERE "isReading";

INSERT INTO "HabitLog" ("id", "habitId", "date")
SELECT gen_random_uuid(), "Habit"."id", "days"."date"
FROM (SELECT DISTINCT "userId", "date" FROM "ReadingLog") AS "days"
JOIN "Habit" ON "Habit"."userId" = "days"."userId" AND "Habit"."isReading";

INSERT INTO "ActivityEvent" ("id", "userId", "type", "date", "refId")
SELECT gen_random_uuid(), "Habit"."userId", 'HABIT_LOG', "HabitLog"."date", "HabitLog"."id"
FROM "HabitLog" JOIN "Habit" ON "Habit"."id" = "HabitLog"."habitId" AND "Habit"."isReading";
