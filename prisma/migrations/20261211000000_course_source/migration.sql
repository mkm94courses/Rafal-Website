-- Remember which course a copy was made from (template → trainee copy, or a duplicate)
ALTER TABLE "Course" ADD COLUMN "sourceId" TEXT;

CREATE INDEX "Course_sourceId_idx" ON "Course"("sourceId");
