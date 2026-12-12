-- Relations, indexes and integrity checks (performance + data safety).
-- Only adds indexes/constraints and clears dangling references; no column or row of real data is removed.

-- ───────── 1. Dangling references → NULL, so the new foreign keys can be added ─────────
-- A course / diet copied for a trainee whose profile no longer exists
UPDATE "Course" c SET "forProfileId" = NULL
WHERE c."forProfileId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "Profile" p WHERE p."id" = c."forProfileId");
UPDATE "DietPlan" d SET "forProfileId" = NULL
WHERE d."forProfileId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "Profile" p WHERE p."id" = d."forProfileId");
-- A copy whose original course was deleted
UPDATE "Course" c SET "sourceId" = NULL
WHERE c."sourceId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "Course" o WHERE o."id" = c."sourceId");

-- ───────── 2. Indexes ─────────
-- DropIndex
DROP INDEX "Profile_role_idx";
-- DropIndex
DROP INDEX "Subscription_profileId_idx";
-- DropIndex
DROP INDEX "Subscription_status_idx";
-- CreateIndex
CREATE INDEX "Attachment_profileId_createdAt_idx" ON "Attachment"("profileId", "createdAt");
-- CreateIndex
CREATE INDEX "Attachment_path_idx" ON "Attachment"("path");
-- CreateIndex
CREATE INDEX "Challenge_isActive_createdAt_idx" ON "Challenge"("isActive", "createdAt" DESC);
-- CreateIndex
CREATE INDEX "ChallengeSubmission_profileId_status_idx" ON "ChallengeSubmission"("profileId", "status");
-- CreateIndex
CREATE INDEX "ChallengeSubmission_status_createdAt_idx" ON "ChallengeSubmission"("status", "createdAt");
-- CreateIndex
CREATE INDEX "ChallengeSubmission_status_reviewedAt_idx" ON "ChallengeSubmission"("status", "reviewedAt" DESC);
-- CreateIndex
CREATE INDEX "Course_forProfileId_idx" ON "Course"("forProfileId");
-- CreateIndex
CREATE INDEX "Course_isTemplate_name_idx" ON "Course"("isTemplate", "name");
-- CreateIndex
CREATE INDEX "Course_updatedAt_idx" ON "Course"("updatedAt" DESC);
-- CreateIndex
CREATE INDEX "CourseExercise_dayId_order_idx" ON "CourseExercise"("dayId", "order");
-- CreateIndex
CREATE INDEX "CourseExercise_exerciseId_idx" ON "CourseExercise"("exerciseId");
-- CreateIndex
CREATE INDEX "DietMeal_dietPlanId_option_order_idx" ON "DietMeal"("dietPlanId", "option", "order");
-- CreateIndex
CREATE INDEX "DietMealItem_mealId_idx" ON "DietMealItem"("mealId");
-- CreateIndex
CREATE INDEX "DietMealItem_foodSourceId_idx" ON "DietMealItem"("foodSourceId");
-- CreateIndex
CREATE INDEX "DietPlan_forProfileId_idx" ON "DietPlan"("forProfileId");
-- CreateIndex
CREATE INDEX "DietPlan_isTemplate_name_idx" ON "DietPlan"("isTemplate", "name");
-- CreateIndex
CREATE INDEX "DietPlan_updatedAt_idx" ON "DietPlan"("updatedAt" DESC);
-- CreateIndex
CREATE INDEX "FoodSource_category_nameAr_idx" ON "FoodSource"("category", "nameAr");
-- CreateIndex
CREATE INDEX "Plan_isActive_sortOrder_idx" ON "Plan"("isActive", "sortOrder");
-- CreateIndex
CREATE INDEX "Profile_role_createdAt_idx" ON "Profile"("role", "createdAt" DESC);
-- CreateIndex
CREATE INDEX "Profile_role_fullName_idx" ON "Profile"("role", "fullName");
-- CreateIndex
CREATE INDEX "Profile_courseId_idx" ON "Profile"("courseId");
-- CreateIndex
CREATE INDEX "Profile_dietPlanId_idx" ON "Profile"("dietPlanId");
-- CreateIndex
CREATE INDEX "Profile_supervisorId_idx" ON "Profile"("supervisorId");
-- CreateIndex
CREATE INDEX "Profile_avatarUrl_idx" ON "Profile"("avatarUrl");
-- CreateIndex
CREATE INDEX "RenewalRequest_profileId_status_idx" ON "RenewalRequest"("profileId", "status");
-- CreateIndex
CREATE INDEX "RenewalRequest_status_createdAt_idx" ON "RenewalRequest"("status", "createdAt" DESC);
-- CreateIndex
CREATE INDEX "RenewalRequest_planId_idx" ON "RenewalRequest"("planId");
-- CreateIndex
CREATE INDEX "Subscription_profileId_createdAt_idx" ON "Subscription"("profileId", "createdAt" DESC);
-- CreateIndex
CREATE INDEX "Subscription_status_endDate_idx" ON "Subscription"("status", "endDate");
-- CreateIndex
CREATE INDEX "Subscription_status_createdAt_idx" ON "Subscription"("status", "createdAt");
-- CreateIndex
CREATE INDEX "Subscription_planId_idx" ON "Subscription"("planId");
-- CreateIndex
CREATE INDEX "Testimonial_published_sortOrder_idx" ON "Testimonial"("published", "sortOrder");
-- CreateIndex
CREATE INDEX "TrainingMonth_planId_idx" ON "TrainingMonth"("planId");
-- CreateIndex
CREATE INDEX "TrainingMonth_courseId_idx" ON "TrainingMonth"("courseId");
-- CreateIndex
CREATE INDEX "TrainingMonth_dietPlanId_idx" ON "TrainingMonth"("dietPlanId");
-- CreateIndex
CREATE INDEX "WorkoutLog_courseExerciseId_profileId_setIndex_loggedAt_idx" ON "WorkoutLog"("courseExerciseId", "profileId", "setIndex", "loggedAt");
-- CreateIndex
CREATE INDEX "WorkoutLog_loggedAt_profileId_idx" ON "WorkoutLog"("loggedAt", "profileId");
-- AddForeignKey
ALTER TABLE "Course" ADD CONSTRAINT "Course_forProfileId_fkey" FOREIGN KEY ("forProfileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "Course" ADD CONSTRAINT "Course_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Course"("id") ON DELETE SET NULL ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "DietPlan" ADD CONSTRAINT "DietPlan_forProfileId_fkey" FOREIGN KEY ("forProfileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ───────── 3. Integrity checks ─────────
-- NOT VALID: enforced on every new insert/update, without failing on any older row.
ALTER TABLE "Plan" ADD CONSTRAINT "Plan_price_check" CHECK ("price" >= 0) NOT VALID;
ALTER TABLE "Plan" ADD CONSTRAINT "Plan_oldPrice_check" CHECK ("oldPrice" IS NULL OR "oldPrice" >= 0) NOT VALID;
ALTER TABLE "Plan" ADD CONSTRAINT "Plan_durationDays_check" CHECK ("durationDays" > 0) NOT VALID;
ALTER TABLE "TrainingMonth" ADD CONSTRAINT "TrainingMonth_number_check" CHECK ("number" >= 1) NOT VALID;
ALTER TABLE "WeightEntry" ADD CONSTRAINT "WeightEntry_weightKg_check" CHECK ("weightKg" > 0) NOT VALID;
ALTER TABLE "WorkoutLog" ADD CONSTRAINT "WorkoutLog_values_check" CHECK ("setIndex" >= 0 AND "reps" >= 0 AND "weightKg" >= 0) NOT VALID;
ALTER TABLE "CourseExercise" ADD CONSTRAINT "CourseExercise_values_check" CHECK ("sets" >= 0 AND "restSec" >= 0) NOT VALID;
ALTER TABLE "DietMeal" ADD CONSTRAINT "DietMeal_option_check" CHECK ("option" >= 1) NOT VALID;
ALTER TABLE "DietMealItem" ADD CONSTRAINT "DietMealItem_grams_check" CHECK ("grams" >= 0) NOT VALID;
ALTER TABLE "DietPlan" ADD CONSTRAINT "DietPlan_optionsCount_check" CHECK ("optionsCount" >= 1) NOT VALID;
ALTER TABLE "Challenge" ADD CONSTRAINT "Challenge_points_check" CHECK ("points" >= 0) NOT VALID;

-- ───────── 4. Row Level Security on the month history table (missed when it was created) ─────────
-- Same as every other table: the public Data API roles get nothing; the app goes through Prisma.
ALTER TABLE "TrainingMonth" ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
     AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE "TrainingMonth" FROM anon, authenticated';
  END IF;
END $$;

-- Fresh planner statistics for the new indexes
ANALYZE;
