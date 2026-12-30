-- CreateEnum
CREATE TYPE "StudyType" AS ENUM ('TEXTBOOK', 'LECTURE', 'ETC');

-- CreateEnum
CREATE TYPE "StudyStatus" AS ENUM ('PLANNED', 'ACTIVE', 'PAUSED', 'DONE', 'DROPPED');

-- CreateTable
CREATE TABLE "Study" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "type" "StudyType" NOT NULL,
    "status" "StudyStatus" NOT NULL,
    "unit" TEXT NOT NULL,
    "total" INTEGER,
    "startOn" DATE,
    "dueOn" DATE,
    "doneOn" DATE,
    "author" TEXT,
    "isbn13" TEXT,
    "coverUrl" TEXT,
    "materialUrl" TEXT,
    "noteUrl" TEXT,
    "goalId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Study_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudyLog" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "studyId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "startValue" INTEGER,
    "endValue" INTEGER,
    "memo" TEXT,
    "noteUrl" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudyLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Study_userId_idx" ON "Study"("userId");

-- CreateIndex
CREATE INDEX "Study_goalId_idx" ON "Study"("goalId");

-- CreateIndex
CREATE INDEX "StudyLog_userId_date_idx" ON "StudyLog"("userId", "date");

-- CreateIndex
CREATE INDEX "StudyLog_studyId_idx" ON "StudyLog"("studyId");

-- AddForeignKey
ALTER TABLE "Study" ADD CONSTRAINT "Study_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Study" ADD CONSTRAINT "Study_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "Goal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudyLog" ADD CONSTRAINT "StudyLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudyLog" ADD CONSTRAINT "StudyLog_studyId_fkey" FOREIGN KEY ("studyId") REFERENCES "Study"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Study" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StudyLog" ENABLE ROW LEVEL SECURITY;
