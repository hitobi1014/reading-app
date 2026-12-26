-- AlterEnum
ALTER TYPE "ActivityType" ADD VALUE 'READING';
ALTER TYPE "ActivityType" ADD VALUE 'FINISH';

-- CreateTable
CREATE TABLE "ReadingLog" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "bookId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "startValue" INTEGER NOT NULL,
    "endValue" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReadingLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ReadingLog_userId_date_idx" ON "ReadingLog"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "ReadingLog_bookId_startValue_key" ON "ReadingLog"("bookId", "startValue");

-- AddForeignKey
ALTER TABLE "ReadingLog" ADD CONSTRAINT "ReadingLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReadingLog" ADD CONSTRAINT "ReadingLog_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "Book"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ReadingLog" ENABLE ROW LEVEL SECURITY;
