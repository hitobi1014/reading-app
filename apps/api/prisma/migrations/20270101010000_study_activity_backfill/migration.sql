-- 전에 남긴 공부 기록도 활동으로 센다. 새로 더한 enum 값은 더한 트랜잭션 안에서 쓸 수 없어 따로 둔다
INSERT INTO "ActivityEvent" ("id", "userId", "type", "date", "refId", "goalId")
SELECT gen_random_uuid(), l."userId", 'STUDY', l."date", l."id", s."goalId"
FROM "StudyLog" l
JOIN "Study" s ON s."id" = l."studyId"
ON CONFLICT ("type", "refId") DO NOTHING;
