-- Named meals and a per-plan number of options
ALTER TABLE "DietMeal" ADD COLUMN "name" TEXT,
ALTER COLUMN "type" SET DEFAULT 'BREAKFAST';

ALTER TABLE "DietPlan" ADD COLUMN "optionsCount" INTEGER NOT NULL DEFAULT 2;

-- Plans that already use more options than the default keep them all
UPDATE "DietPlan" p SET "optionsCount" = m.mx
FROM (SELECT "dietPlanId", MAX("option") AS mx FROM "DietMeal" GROUP BY "dietPlanId") m
WHERE m."dietPlanId" = p.id AND m.mx > 2;
