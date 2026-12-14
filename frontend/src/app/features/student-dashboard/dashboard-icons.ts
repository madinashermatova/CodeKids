import {
  LucideAtom,
  LucideBookOpen,
  LucideBraces,
  LucideBug,
  LucideCodeXml,
  LucideFlame,
  LucideFootprints,
  LucideGamepad2,
  LucideIconInput,
  LucideMoon,
  LucidePalette,
  LucideRoute,
  LucideTarget,
  LucideTrophy,
  LucideZap,
} from '@lucide/angular';
import { AchievementCode, CourseCode, MissionCode } from './models/dashboard.models';

/** Maps API codes to icons so the backend never sends presentation details. */
export const COURSE_ICONS: Record<CourseCode, LucideIconInput> = {
  html: LucideCodeXml,
  css: LucidePalette,
  javascript: LucideBraces,
  angular: LucideCodeXml,
  react: LucideAtom,
  'frontend-path': LucideRoute,
};

export const MISSION_ICONS: Record<MissionCode, LucideIconInput> = {
  'complete-lesson': LucideBookOpen,
  'pass-quiz': LucideTarget,
  'solve-challenge': LucideGamepad2,
  'earn-xp': LucideZap,
};

export const ACHIEVEMENT_ICONS: Record<AchievementCode, LucideIconInput> = {
  'first-steps': LucideFootprints,
  'quiz-ace': LucideTrophy,
  streak: LucideFlame,
  'html-explorer': LucideCodeXml,
  'bug-hunter': LucideBug,
  'night-owl': LucideMoon,
};
