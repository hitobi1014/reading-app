-- CreateEnum
CREATE TYPE "ActivityType" AS ENUM ('TASK');

-- CreateTable
CREATE TABLE "Task" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "date" DATE,
    "repeatRule" TEXT,
    "doneAt" TIMESTAMPTZ(3),
    "previousId" UUID,
    "isEdited" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityEvent" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "type" "ActivityType" NOT NULL,
    "date" DATE NOT NULL,
    "refId" UUID NOT NULL,

    CONSTRAINT "ActivityEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Task_previousId_key" ON "Task"("previousId");

-- CreateIndex
CREATE INDEX "Task_userId_doneAt_idx" ON "Task"("userId", "doneAt");

-- CreateIndex
CREATE INDEX "ActivityEvent_userId_date_idx" ON "ActivityEvent"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "ActivityEvent_type_refId_key" ON "ActivityEvent"("type", "refId");

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_previousId_fkey" FOREIGN KEY ("previousId") REFERENCES "Task"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityEvent" ADD CONSTRAINT "ActivityEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Task" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ActivityEvent" ENABLE ROW LEVEL SECURITY;
