-- CreateEnum
CREATE TYPE "BookFormat" AS ENUM ('PAPER', 'EBOOK', 'AUDIOBOOK', 'WEB_NOVEL');

-- CreateEnum
CREATE TYPE "ProgressUnit" AS ENUM ('PAGE', 'PERCENT', 'MINUTE', 'EPISODE');

-- CreateEnum
CREATE TYPE "BookStatus" AS ENUM ('PLANNED', 'READING', 'FINISHED', 'DROPPED');

-- CreateTable
CREATE TABLE "Book" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "author" TEXT,
    "publisher" TEXT,
    "isbn13" TEXT,
    "coverUrl" TEXT,
    "sourceUrl" TEXT,
    "format" "BookFormat" NOT NULL,
    "progressUnit" "ProgressUnit" NOT NULL,
    "total" INTEGER,
    "status" "BookStatus" NOT NULL,
    "startedOn" DATE,
    "finishedOn" DATE,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Book_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Book_userId_isbn13_key" ON "Book"("userId", "isbn13");

-- AddForeignKey
ALTER TABLE "Book" ADD CONSTRAINT "Book_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Book" ENABLE ROW LEVEL SECURITY;
