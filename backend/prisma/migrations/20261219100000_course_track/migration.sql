-- CreateEnum
CREATE TYPE "CourseTrack" AS ENUM ('HTML', 'CSS', 'JAVASCRIPT', 'TYPESCRIPT', 'GIT', 'GITHUB', 'COMPUTER_LITERACY');

-- AlterTable: optional, so every existing course stays valid with no track.
ALTER TABLE "Course" ADD COLUMN "track" "CourseTrack";
