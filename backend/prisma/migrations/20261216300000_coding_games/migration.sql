-- AlterEnum
ALTER TYPE "XpSource" ADD VALUE 'GAME';

-- CreateTable
CREATE TABLE "GameLevelProgress" (
    "studentId" UUID NOT NULL,
    "levelCode" VARCHAR(40) NOT NULL,
    "completedAt" TIMESTAMPTZ(3) NOT NULL,
    "bestBlocks" SMALLINT NOT NULL,
    "stars" SMALLINT NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "GameLevelProgress_pkey" PRIMARY KEY ("studentId","levelCode")
);

-- AddForeignKey
ALTER TABLE "GameLevelProgress" ADD CONSTRAINT "GameLevelProgress_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;



-- ── Hand-written constraints ────────────────────────────────────────────────────────────
-- Level codes look like "maze-01" (definitions live in code).
ALTER TABLE "GameLevelProgress" ADD CONSTRAINT "GameLevelProgress_levelCode_format"
  CHECK ("levelCode" ~ '^[a-z]+(-[a-z0-9]+)*$');
-- P8-2: programs have 1–50 blocks; P8-5: 1–3 stars.
ALTER TABLE "GameLevelProgress" ADD CONSTRAINT "GameLevelProgress_bestBlocks_range" CHECK ("bestBlocks" BETWEEN 1 AND 50);
ALTER TABLE "GameLevelProgress" ADD CONSTRAINT "GameLevelProgress_stars_range" CHECK ("stars" BETWEEN 1 AND 3);
