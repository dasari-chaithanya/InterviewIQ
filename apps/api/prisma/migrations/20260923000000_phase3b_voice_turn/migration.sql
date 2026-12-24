-- Phase 3B: voice turn ledger (additive only).
-- No existing tables, columns, constraints, or data are modified.

-- CreateEnum
CREATE TYPE "VoiceTurnAction" AS ENUM ('CONTINUE', 'END');

-- CreateTable
CREATE TABLE "VoiceTurn" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "turnId" TEXT NOT NULL,
    "transcript" TEXT NOT NULL DEFAULT '',
    "responseText" TEXT NOT NULL,
    "action" "VoiceTurnAction" NOT NULL DEFAULT 'CONTINUE',
    "nextQuestionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VoiceTurn_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VoiceTurn_sessionId_idx" ON "VoiceTurn"("sessionId");

-- CreateIndex
CREATE INDEX "VoiceTurn_questionId_idx" ON "VoiceTurn"("questionId");

-- CreateIndex
CREATE UNIQUE INDEX "VoiceTurn_sessionId_turnId_key" ON "VoiceTurn"("sessionId", "turnId");

-- AddForeignKey
ALTER TABLE "VoiceTurn" ADD CONSTRAINT "VoiceTurn_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "InterviewSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VoiceTurn" ADD CONSTRAINT "VoiceTurn_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "InterviewQuestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
