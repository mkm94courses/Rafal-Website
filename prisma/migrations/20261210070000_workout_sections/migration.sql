-- Training days split into three stages (warm up, workout, cardio) with free-text set cells
CREATE TYPE "WorkoutSection" AS ENUM ('WARMUP', 'WORKOUT', 'CARDIO');

ALTER TABLE "CourseDay" ADD COLUMN "setCounts" INTEGER[] DEFAULT ARRAY[4, 4, 4]::INTEGER[];

ALTER TABLE "CourseExercise" ADD COLUMN "section" "WorkoutSection" NOT NULL DEFAULT 'WORKOUT',
ADD COLUMN "setValues" TEXT[] DEFAULT ARRAY[]::TEXT[];
