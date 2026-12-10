-- Trainee history, one row per month (الشهر الأول، الثاني …)
CREATE TABLE "TrainingMonth" (
    "id" TEXT NOT NULL,
    "profileId" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "planId" TEXT,
    "courseId" TEXT,
    "courseName" TEXT,
    "dietPlanId" TEXT,
    "dietName" TEXT,
    "answers" JSONB,
    "answeredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrainingMonth_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TrainingMonth_profileId_number_key" ON "TrainingMonth"("profileId", "number");

ALTER TABLE "TrainingMonth" ADD CONSTRAINT "TrainingMonth_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TrainingMonth" ADD CONSTRAINT "TrainingMonth_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TrainingMonth" ADD CONSTRAINT "TrainingMonth_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TrainingMonth" ADD CONSTRAINT "TrainingMonth_dietPlanId_fkey" FOREIGN KEY ("dietPlanId") REFERENCES "DietPlan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ───────── Backfill (approximate): rebuild past months from each trainee's latest subscription ─────────
-- The subscription span is cut into 30-day months; the last month ends on the subscription's end date.
WITH latest AS (
  SELECT DISTINCT ON (s."profileId") s."profileId", s."planId", s."startDate", s."endDate"
  FROM "Subscription" s
  JOIN "Profile" pr ON pr."id" = s."profileId" AND pr."role" = 'TRAINEE'
  ORDER BY s."profileId", s."createdAt" DESC
), spans AS (
  SELECT *,
    CASE WHEN "startDate" IS NULL OR "endDate" IS NULL OR "endDate" <= "startDate" THEN 1
         ELSE GREATEST(1, ROUND(EXTRACT(EPOCH FROM ("endDate" - "startDate")) / 86400.0 / 30)::int) END AS n
  FROM latest
)
INSERT INTO "TrainingMonth" ("id", "profileId", "number", "startDate", "endDate", "planId", "updatedAt")
SELECT
  'tm' || substr(md5(sp."profileId"::text || ':' || k::text || ':' || random()::text), 1, 23),
  sp."profileId",
  k,
  CASE WHEN sp."startDate" IS NULL THEN NULL ELSE sp."startDate" + ((k - 1) * 30) * INTERVAL '1 day' END,
  CASE WHEN sp."startDate" IS NULL THEN sp."endDate"
       WHEN k = sp.n THEN sp."endDate"
       ELSE sp."startDate" + (k * 30) * INTERVAL '1 day' END,
  sp."planId",
  CURRENT_TIMESTAMP
FROM spans sp
CROSS JOIN LATERAL generate_series(1, sp.n) AS k;

-- Course and diet per month: the trainee's own copy made most recently before the month ended,
-- otherwise the one assigned now.
UPDATE "TrainingMonth" m SET "courseId" = COALESCE(
  (SELECT c."id" FROM "Course" c
    WHERE c."forProfileId" = m."profileId" AND c."createdAt" <= COALESCE(m."endDate", CURRENT_TIMESTAMP)
    ORDER BY c."createdAt" DESC LIMIT 1),
  (SELECT p."courseId" FROM "Profile" p WHERE p."id" = m."profileId"));

UPDATE "TrainingMonth" m SET "dietPlanId" = COALESCE(
  (SELECT d."id" FROM "DietPlan" d
    WHERE d."forProfileId" = m."profileId" AND d."createdAt" <= COALESCE(m."endDate", CURRENT_TIMESTAMP)
    ORDER BY d."createdAt" DESC LIMIT 1),
  (SELECT p."dietPlanId" FROM "Profile" p WHERE p."id" = m."profileId"));

UPDATE "TrainingMonth" m SET "courseName" = c."name" FROM "Course" c WHERE c."id" = m."courseId";
UPDATE "TrainingMonth" m SET "dietName" = d."name" FROM "DietPlan" d WHERE d."id" = m."dietPlanId";

-- Month 1 carries the sign-up questionnaire
UPDATE "TrainingMonth" m
SET "answers" = to_jsonb(i) - 'id' - 'profileId' - 'createdAt' - 'updatedAt',
    "answeredAt" = i."createdAt"
FROM "Intake" i
WHERE i."profileId" = m."profileId" AND m."number" = 1;
