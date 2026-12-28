-- CreateEnum
CREATE TYPE "DdayKind" AS ENUM ('UPCOMING', 'YEARLY', 'SINCE', 'QUIT');

-- CreateEnum
CREATE TYPE "DdayEnding" AS ENUM ('START', 'TOGETHER', 'DO', 'QUIT');

-- CreateTable
CREATE TABLE "Dday" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "kind" "DdayKind" NOT NULL,
    "title" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "ending" "DdayEnding",
    "isFromOne" BOOLEAN NOT NULL DEFAULT false,
    "hasYears" BOOLEAN NOT NULL DEFAULT false,
    "isPinned" BOOLEAN NOT NULL DEFAULT false,
    "bestDays" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Dday_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Dday_userId_idx" ON "Dday"("userId");

-- AddForeignKey
ALTER TABLE "Dday" ADD CONSTRAINT "Dday_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Dday" ENABLE ROW LEVEL SECURITY;
