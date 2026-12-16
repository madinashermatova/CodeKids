-- CreateTable
CREATE TABLE "RankingConfig" (
    "id" SMALLINT NOT NULL DEFAULT 1,
    "weightQuality" SMALLINT NOT NULL DEFAULT 40,
    "weightProgress" SMALLINT NOT NULL DEFAULT 30,
    "weightConsistency" SMALLINT NOT NULL DEFAULT 20,
    "weightAchievements" SMALLINT NOT NULL DEFAULT 10,
    "courseWeightQuality" SMALLINT NOT NULL DEFAULT 45,
    "courseWeightProgress" SMALLINT NOT NULL DEFAULT 35,
    "courseWeightConsistency" SMALLINT NOT NULL DEFAULT 20,
    "weeklyLessonTarget" SMALLINT NOT NULL DEFAULT 5,
    "monthlyLessonTarget" SMALLINT NOT NULL DEFAULT 20,
    "factorFirstAttempt" SMALLINT NOT NULL DEFAULT 100,
    "factorSecondAttempt" SMALLINT NOT NULL DEFAULT 85,
    "factorLaterAttempt" SMALLINT NOT NULL DEFAULT 70,
    "factorAfterRewatch" SMALLINT NOT NULL DEFAULT 60,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "RankingConfig_pkey" PRIMARY KEY ("id")
);



-- ── Hand-written constraints and the single default row ────────────────────────────────
ALTER TABLE "RankingConfig" ADD CONSTRAINT "RankingConfig_single_row" CHECK ("id" = 1);
ALTER TABLE "RankingConfig" ADD CONSTRAINT "RankingConfig_weights_sum"
  CHECK ("weightQuality" + "weightProgress" + "weightConsistency" + "weightAchievements" = 100);
ALTER TABLE "RankingConfig" ADD CONSTRAINT "RankingConfig_course_weights_sum"
  CHECK ("courseWeightQuality" + "courseWeightProgress" + "courseWeightConsistency" = 100);
ALTER TABLE "RankingConfig" ADD CONSTRAINT "RankingConfig_weights_range" CHECK (
  LEAST("weightQuality", "weightProgress", "weightConsistency", "weightAchievements",
        "courseWeightQuality", "courseWeightProgress", "courseWeightConsistency") >= 0);
ALTER TABLE "RankingConfig" ADD CONSTRAINT "RankingConfig_targets_range"
  CHECK ("weeklyLessonTarget" BETWEEN 1 AND 100 AND "monthlyLessonTarget" BETWEEN 1 AND 400);
-- Factors 1–100 % and never rewarding more attempts: 1st ≥ 2nd ≥ later ≥ after rewatch.
ALTER TABLE "RankingConfig" ADD CONSTRAINT "RankingConfig_factors_order" CHECK (
  "factorFirstAttempt" <= 100 AND "factorFirstAttempt" >= "factorSecondAttempt"
  AND "factorSecondAttempt" >= "factorLaterAttempt" AND "factorLaterAttempt" >= "factorAfterRewatch"
  AND "factorAfterRewatch" >= 1);

-- P7-1 defaults.
INSERT INTO "RankingConfig" ("id", "updatedAt") VALUES (1, CURRENT_TIMESTAMP);
