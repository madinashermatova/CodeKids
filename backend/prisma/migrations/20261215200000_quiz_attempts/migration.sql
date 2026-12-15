-- CreateEnum
CREATE TYPE "QuizAttemptStatus" AS ENUM ('OPEN', 'SUBMITTED');

-- CreateTable
CREATE TABLE "QuizAttempt" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "lessonId" UUID NOT NULL,
    "quizId" UUID NOT NULL,
    "attemptSet" SMALLINT NOT NULL,
    "attemptNumber" SMALLINT NOT NULL,
    "status" "QuizAttemptStatus" NOT NULL DEFAULT 'OPEN',
    "passingScore" SMALLINT NOT NULL,
    "attemptsPerSet" SMALLINT NOT NULL,
    "questionOrder" UUID[],
    "optionOrder" JSONB NOT NULL,
    "pointsEarned" SMALLINT,
    "pointsTotal" SMALLINT,
    "scorePercent" SMALLINT,
    "passed" BOOLEAN,
    "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "submittedAt" TIMESTAMPTZ(3),

    CONSTRAINT "QuizAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuizAnswer" (
    "attemptId" UUID NOT NULL,
    "questionId" UUID NOT NULL,
    "selectedOptionIds" UUID[],
    "isCorrect" BOOLEAN NOT NULL,
    "pointsAwarded" SMALLINT NOT NULL,

    CONSTRAINT "QuizAnswer_pkey" PRIMARY KEY ("attemptId","questionId")
);

-- CreateIndex
CREATE INDEX "QuizAttempt_quizId_idx" ON "QuizAttempt"("quizId");

-- CreateIndex
CREATE INDEX "QuizAttempt_studentId_lessonId_idx" ON "QuizAttempt"("studentId", "lessonId");

-- CreateIndex
CREATE UNIQUE INDEX "QuizAttempt_studentId_quizId_attemptSet_attemptNumber_key" ON "QuizAttempt"("studentId", "quizId", "attemptSet", "attemptNumber");

-- CreateIndex
CREATE INDEX "QuizAnswer_questionId_idx" ON "QuizAnswer"("questionId");

-- AddForeignKey
ALTER TABLE "QuizAttempt" ADD CONSTRAINT "QuizAttempt_studentId_lessonId_fkey" FOREIGN KEY ("studentId", "lessonId") REFERENCES "LessonProgress"("studentId", "lessonId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuizAttempt" ADD CONSTRAINT "QuizAttempt_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "Quiz"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuizAnswer" ADD CONSTRAINT "QuizAnswer_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "QuizAttempt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuizAnswer" ADD CONSTRAINT "QuizAnswer_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE RESTRICT ON UPDATE CASCADE;



-- ── Hand-written constraints (Prisma cannot express CHECKs or partial indexes) ────────────
-- QuizAttempt
-- At most one OPEN attempt per student and quiz (P5-2, P5-8): a parallel start cannot create two.
CREATE UNIQUE INDEX "QuizAttempt_one_open_per_student_quiz" ON "QuizAttempt"("studentId", "quizId") WHERE "status" = 'OPEN';
ALTER TABLE "QuizAttempt" ADD CONSTRAINT "QuizAttempt_set_positive" CHECK ("attemptSet" >= 1);
-- Same limits as the admin quiz settings (attempts 1–10, pass 1–100 %).
ALTER TABLE "QuizAttempt" ADD CONSTRAINT "QuizAttempt_settings_range"
  CHECK ("attemptsPerSet" BETWEEN 1 AND 10 AND "passingScore" BETWEEN 1 AND 100);
-- No attempt beyond the set size: the 4th attempt of a 3-attempt set cannot exist.
ALTER TABLE "QuizAttempt" ADD CONSTRAINT "QuizAttempt_number_in_set" CHECK ("attemptNumber" BETWEEN 1 AND "attemptsPerSet");
ALTER TABLE "QuizAttempt" ADD CONSTRAINT "QuizAttempt_questions_present"
  CHECK ("questionOrder" IS NOT NULL AND cardinality("questionOrder") >= 1);
-- OPEN: no results yet. SUBMITTED: every result field set and consistent.
ALTER TABLE "QuizAttempt" ADD CONSTRAINT "QuizAttempt_results_consistent" CHECK (
  ("status" = 'OPEN' AND "submittedAt" IS NULL AND "pointsEarned" IS NULL AND "pointsTotal" IS NULL
     AND "scorePercent" IS NULL AND "passed" IS NULL)
  OR
  ("status" = 'SUBMITTED' AND "submittedAt" IS NOT NULL AND "pointsTotal" >= 1
     AND "pointsEarned" BETWEEN 0 AND "pointsTotal" AND "scorePercent" BETWEEN 0 AND 100
     AND "passed" IS NOT NULL)
);
-- A failed attempt can never be stored as passed (spec §17.4): passed ⇔ earned × 100 ≥ pass × total.
ALTER TABLE "QuizAttempt" ADD CONSTRAINT "QuizAttempt_passed_matches_score" CHECK (
  "status" = 'OPEN' OR "passed" = ("pointsEarned" * 100 >= "passingScore" * "pointsTotal")
);
ALTER TABLE "QuizAttempt" ADD CONSTRAINT "QuizAttempt_submitted_after_start"
  CHECK ("submittedAt" IS NULL OR "submittedAt" >= "startedAt");

-- QuizAnswer
ALTER TABLE "QuizAnswer" ADD CONSTRAINT "QuizAnswer_selection_present"
  CHECK ("selectedOptionIds" IS NOT NULL AND cardinality("selectedOptionIds") >= 1);
ALTER TABLE "QuizAnswer" ADD CONSTRAINT "QuizAnswer_points_range" CHECK ("pointsAwarded" BETWEEN 0 AND 10);
ALTER TABLE "QuizAnswer" ADD CONSTRAINT "QuizAnswer_points_only_if_correct" CHECK ("isCorrect" OR "pointsAwarded" = 0);
