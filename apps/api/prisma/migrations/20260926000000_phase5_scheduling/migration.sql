-- Phase 5: interview scheduling (additive only).
-- Adds an optional scheduled instant + IANA timezone to InterviewSession
-- and a SCHEDULED status value. No existing columns, constraints, or data
-- are modified. Existing rows keep scheduledAt/scheduledTimezone NULL and
-- behave exactly as before (instant interviews).

-- AlterEnum
ALTER TYPE "InterviewStatus" ADD VALUE 'SCHEDULED';

-- AlterTable
ALTER TABLE "InterviewSession" ADD COLUMN "scheduledAt" TIMESTAMPTZ,
ADD COLUMN "scheduledTimezone" TEXT;
