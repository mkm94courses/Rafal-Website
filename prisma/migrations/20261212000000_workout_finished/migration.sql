-- "Finish this day's workout": closes the day's logged sets (kept in history) so the training page starts empty again
ALTER TABLE "WorkoutLog" ADD COLUMN "finishedAt" TIMESTAMP(3);
