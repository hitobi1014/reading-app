-- 읽기 시작한 시각 대신 독서 기록마다 시각을 남긴다
ALTER TABLE "Book" DROP COLUMN "startedTime";

ALTER TABLE "ReadingLog" ADD COLUMN "time" TEXT;

-- 그날 바로 적은 기록은 저장한 시각이 곧 기록한 시각이다. 나중에 날짜를 고친 기록은 시각을 알 수 없어 비워 둔다
UPDATE "ReadingLog"
SET "time" = to_char("createdAt" AT TIME ZONE 'Asia/Seoul', 'HH24:MI')
WHERE ("createdAt" AT TIME ZONE 'Asia/Seoul')::date = "date";
