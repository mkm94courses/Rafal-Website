-- Target muscles chosen by the coach for each training day
CREATE TYPE "TargetMuscle" AS ENUM ('FULL_BODY', 'CHEST', 'BACK', 'SHOULDERS', 'BICEPS', 'TRICEPS', 'FOREARMS', 'ABS', 'QUADS', 'HAMSTRINGS', 'GLUTES', 'CALVES');

ALTER TABLE "CourseDay" ADD COLUMN "targets" "TargetMuscle"[] DEFAULT ARRAY[]::"TargetMuscle"[];
