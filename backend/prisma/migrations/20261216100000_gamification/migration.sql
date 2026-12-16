-- CreateEnum
CREATE TYPE "XpSource" AS ENUM ('LESSON', 'QUIZ_FIRST_TRY', 'MODULE', 'COURSE', 'MISSION', 'ACHIEVEMENT');

-- AlterTable
ALTER TABLE "StudentProfile" ADD COLUMN     "totalXp" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "XpTransaction" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "source" "XpSource" NOT NULL,
    "sourceId" VARCHAR(100) NOT NULL,
    "amount" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "XpTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Level" (
    "level" SMALLINT NOT NULL,
    "xpRequired" INTEGER NOT NULL,

    CONSTRAINT "Level_pkey" PRIMARY KEY ("level")
);

-- CreateTable
CREATE TABLE "StudentAchievement" (
    "studentId" UUID NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "earnedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentAchievement_pkey" PRIMARY KEY ("studentId","code")
);

-- CreateTable
CREATE TABLE "StudentMission" (
    "studentId" UUID NOT NULL,
    "day" DATE NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "completedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentMission_pkey" PRIMARY KEY ("studentId","day","code")
);

-- CreateIndex
CREATE INDEX "XpTransaction_studentId_createdAt_idx" ON "XpTransaction"("studentId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "XpTransaction_studentId_source_sourceId_key" ON "XpTransaction"("studentId", "source", "sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "Level_xpRequired_key" ON "Level"("xpRequired");

-- AddForeignKey
ALTER TABLE "XpTransaction" ADD CONSTRAINT "XpTransaction_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentAchievement" ADD CONSTRAINT "StudentAchievement_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentMission" ADD CONSTRAINT "StudentMission_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;



-- ── Hand-written constraints, trigger and seed (Prisma cannot express these) ─────────────
-- StudentProfile
ALTER TABLE "StudentProfile" ADD CONSTRAINT "StudentProfile_totalXp_non_negative" CHECK ("totalXp" >= 0);

-- XpTransaction: positive, bounded amounts; a non-empty source id.
ALTER TABLE "XpTransaction" ADD CONSTRAINT "XpTransaction_amount_range" CHECK ("amount" BETWEEN 1 AND 1000);
ALTER TABLE "XpTransaction" ADD CONSTRAINT "XpTransaction_sourceId_present" CHECK (length("sourceId") >= 1);
-- The ledger is append-only, like the audit log: UPDATE and DELETE are rejected.
CREATE FUNCTION "xp_ledger_append_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'XpTransaction is append-only (% blocked)', TG_OP USING ERRCODE = 'insufficient_privilege';
END;
$$;
CREATE TRIGGER "XpTransaction_append_only"
  BEFORE UPDATE OR DELETE ON "XpTransaction"
  FOR EACH ROW EXECUTE FUNCTION "xp_ledger_append_only"();

-- Level: level 1 starts at 0 XP; thresholds are non-negative.
ALTER TABLE "Level" ADD CONSTRAINT "Level_level_positive" CHECK ("level" >= 1);
ALTER TABLE "Level" ADD CONSTRAINT "Level_xp_non_negative" CHECK ("xpRequired" >= 0);
ALTER TABLE "Level" ADD CONSTRAINT "Level_first_is_zero" CHECK (("level" = 1) = ("xpRequired" = 0));

-- Codes are upper-case identifiers from the definitions in code.
ALTER TABLE "StudentAchievement" ADD CONSTRAINT "StudentAchievement_code_format" CHECK ("code" ~ '^[A-Z][A-Z0-9_]{1,39}$');
ALTER TABLE "StudentMission" ADD CONSTRAINT "StudentMission_code_format" CHECK ("code" ~ '^[A-Z][A-Z0-9_]{1,39}$');

-- P6-3 level thresholds.
INSERT INTO "Level" ("level", "xpRequired") VALUES
  (1, 0), (2, 100), (3, 250), (4, 450), (5, 700), (6, 1000), (7, 1400), (8, 1900), (9, 2500), (10, 3200);
