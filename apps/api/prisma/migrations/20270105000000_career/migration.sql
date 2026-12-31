-- CreateEnum
CREATE TYPE "Employment" AS ENUM ('FULL_TIME', 'CONTRACT', 'FREELANCE', 'INTERN');

-- CreateTable
CREATE TABLE "Career" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "company" TEXT NOT NULL,
    "employment" "Employment" NOT NULL,
    "role" TEXT NOT NULL,
    "startOn" DATE NOT NULL,
    "endOn" DATE,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Career_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CareerWork" (
    "goalId" UUID NOT NULL,
    "careerId" UUID NOT NULL,
    "role" TEXT,
    "summary" TEXT,
    "duties" TEXT,
    "results" TEXT,
    "skills" TEXT[],

    CONSTRAINT "CareerWork_pkey" PRIMARY KEY ("goalId")
);

-- CreateTable
CREATE TABLE "CareerLog" (
    "id" UUID NOT NULL,
    "careerId" UUID NOT NULL,
    "workId" UUID,
    "title" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "situation" TEXT,
    "solution" TEXT,
    "result" TEXT,
    "isInResume" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CareerLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Career_userId_idx" ON "Career"("userId");

-- CreateIndex
CREATE INDEX "CareerWork_careerId_idx" ON "CareerWork"("careerId");

-- CreateIndex
CREATE INDEX "CareerLog_careerId_idx" ON "CareerLog"("careerId");

-- CreateIndex
CREATE INDEX "CareerLog_workId_idx" ON "CareerLog"("workId");

-- AddForeignKey
ALTER TABLE "Career" ADD CONSTRAINT "Career_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CareerWork" ADD CONSTRAINT "CareerWork_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "Goal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CareerWork" ADD CONSTRAINT "CareerWork_careerId_fkey" FOREIGN KEY ("careerId") REFERENCES "Career"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CareerLog" ADD CONSTRAINT "CareerLog_careerId_fkey" FOREIGN KEY ("careerId") REFERENCES "Career"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CareerLog" ADD CONSTRAINT "CareerLog_workId_fkey" FOREIGN KEY ("workId") REFERENCES "CareerWork"("goalId") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Career" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CareerWork" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CareerLog" ENABLE ROW LEVEL SECURITY;
