-- 전에 끝낸 공부도 활동으로 센다. 새로 더한 enum 값은 더한 트랜잭션 안에서 쓸 수 없어 따로 둔다
INSERT INTO "ActivityEvent" ("id", "userId", "type", "date", "refId", "goalId")
SELECT gen_random_uuid(), "userId", 'STUDY_DONE', "doneOn", "id", "goalId"
FROM "Study"
WHERE "status" = 'DONE' AND "doneOn" IS NOT NULL
ON CONFLICT ("type", "refId") DO NOTHING;
