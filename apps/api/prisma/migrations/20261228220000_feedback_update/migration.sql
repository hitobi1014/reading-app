-- AlterTable
ALTER TABLE "Feedback" ADD COLUMN     "isNewlyDone" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "updateId" TEXT;
