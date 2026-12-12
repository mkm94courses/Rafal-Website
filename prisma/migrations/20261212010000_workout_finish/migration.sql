-- "Finish this day's workout": one row per finish, so a day counts as trained even with no sets typed
CREATE TABLE "WorkoutFinish" (
    "id" TEXT NOT NULL,
    "profileId" UUID NOT NULL,
    "dayId" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkoutFinish_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "WorkoutFinish_profileId_at_idx" ON "WorkoutFinish"("profileId", "at");
CREATE INDEX "WorkoutFinish_at_profileId_idx" ON "WorkoutFinish"("at", "profileId");
CREATE INDEX "WorkoutFinish_dayId_idx" ON "WorkoutFinish"("dayId");

ALTER TABLE "WorkoutFinish" ADD CONSTRAINT "WorkoutFinish_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkoutFinish" ADD CONSTRAINT "WorkoutFinish_dayId_fkey" FOREIGN KEY ("dayId") REFERENCES "CourseDay"("id") ON DELETE CASCADE ON UPDATE CASCADE;
