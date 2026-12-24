-- CreateIndex
CREATE INDEX "Question_status_type_difficulty_idx" ON "Question"("status", "type", "difficulty");
