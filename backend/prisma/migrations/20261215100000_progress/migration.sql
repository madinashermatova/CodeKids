-- CreateEnum
CREATE TYPE "LessonProgressStatus" AS ENUM ('VIDEO_IN_PROGRESS', 'VIDEO_WATCHED', 'QUIZ_LOCKED', 'COMPLETED');

-- CreateTable
CREATE TABLE "LessonProgress" (
    "studentId" UUID NOT NULL,
    "lessonId" UUID NOT NULL,
    "status" "LessonProgressStatus" NOT NULL DEFAULT 'VIDEO_IN_PROGRESS',
    "currentAttemptSet" SMALLINT NOT NULL DEFAULT 1,
    "timeSpentSeconds" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "videoWatchedAt" TIMESTAMPTZ(3),
    "completedAt" TIMESTAMPTZ(3),
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "LessonProgress_pkey" PRIMARY KEY ("studentId","lessonId")
);

-- CreateTable
CREATE TABLE "VideoWatchCycle" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "videoId" UUID NOT NULL,
    "cycle" SMALLINT NOT NULL,
    "segmentCount" SMALLINT NOT NULL,
    "segmentsBitmap" BYTEA NOT NULL,
    "coveredSegments" SMALLINT NOT NULL DEFAULT 0,
    "lastPositionSeconds" INTEGER NOT NULL DEFAULT 0,
    "lastHeartbeatPosition" INTEGER,
    "lastHeartbeatAt" TIMESTAMPTZ(3),
    "completedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VideoWatchCycle_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LessonProgress_lessonId_idx" ON "LessonProgress"("lessonId");

-- CreateIndex
CREATE INDEX "LessonProgress_studentId_updatedAt_idx" ON "LessonProgress"("studentId", "updatedAt");

-- CreateIndex
CREATE INDEX "VideoWatchCycle_videoId_idx" ON "VideoWatchCycle"("videoId");

-- CreateIndex
CREATE UNIQUE INDEX "VideoWatchCycle_studentId_videoId_cycle_key" ON "VideoWatchCycle"("studentId", "videoId", "cycle");

-- AddForeignKey
ALTER TABLE "LessonProgress" ADD CONSTRAINT "LessonProgress_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LessonProgress" ADD CONSTRAINT "LessonProgress_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VideoWatchCycle" ADD CONSTRAINT "VideoWatchCycle_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VideoWatchCycle" ADD CONSTRAINT "VideoWatchCycle_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "Video"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ── Hand-written constraints (Prisma cannot express CHECKs) ──────────────────────────────
-- LessonProgress
ALTER TABLE "LessonProgress" ADD CONSTRAINT "LessonProgress_attemptSet_positive" CHECK ("currentAttemptSet" >= 1);
ALTER TABLE "LessonProgress" ADD CONSTRAINT "LessonProgress_timeSpent_non_negative" CHECK ("timeSpentSeconds" >= 0);
-- COMPLETED if and only if completedAt is set; a completed lesson always had its video watched.
ALTER TABLE "LessonProgress" ADD CONSTRAINT "LessonProgress_completed_consistent"
  CHECK (("status" = 'COMPLETED') = ("completedAt" IS NOT NULL));
ALTER TABLE "LessonProgress" ADD CONSTRAINT "LessonProgress_watched_before_quiz"
  CHECK ("status" = 'VIDEO_IN_PROGRESS' OR "videoWatchedAt" IS NOT NULL);

-- VideoWatchCycle
ALTER TABLE "VideoWatchCycle" ADD CONSTRAINT "VideoWatchCycle_cycle_positive" CHECK ("cycle" >= 1);
-- 21600 s max duration / 5 s min segment = 4320 segments.
ALTER TABLE "VideoWatchCycle" ADD CONSTRAINT "VideoWatchCycle_segmentCount_range" CHECK ("segmentCount" BETWEEN 1 AND 4320);
ALTER TABLE "VideoWatchCycle" ADD CONSTRAINT "VideoWatchCycle_bitmap_size"
  CHECK (octet_length("segmentsBitmap") = ("segmentCount" + 7) / 8);
ALTER TABLE "VideoWatchCycle" ADD CONSTRAINT "VideoWatchCycle_covered_range"
  CHECK ("coveredSegments" BETWEEN 0 AND "segmentCount");
ALTER TABLE "VideoWatchCycle" ADD CONSTRAINT "VideoWatchCycle_positions_non_negative"
  CHECK ("lastPositionSeconds" >= 0 AND ("lastHeartbeatPosition" IS NULL OR "lastHeartbeatPosition" >= 0));
ALTER TABLE "VideoWatchCycle" ADD CONSTRAINT "VideoWatchCycle_heartbeat_pair"
  CHECK (("lastHeartbeatPosition" IS NULL) = ("lastHeartbeatAt" IS NULL));
