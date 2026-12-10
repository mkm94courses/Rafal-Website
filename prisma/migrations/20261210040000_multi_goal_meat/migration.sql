-- Subscription goal and preferred meat become multi-choice. Existing answers are kept as one-item lists.
ALTER TABLE "Intake" ADD COLUMN "goals" "Goal"[] NOT NULL DEFAULT ARRAY[]::"Goal"[];
ALTER TABLE "Intake" ADD COLUMN "meatPreferences" "MeatPreference"[] NOT NULL DEFAULT ARRAY[]::"MeatPreference"[];
UPDATE "Intake" SET "goals" = ARRAY["goal"], "meatPreferences" = ARRAY["meatPreference"];
ALTER TABLE "Intake" DROP COLUMN "goal";
ALTER TABLE "Intake" DROP COLUMN "meatPreference";
