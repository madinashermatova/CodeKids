// ⚠️ MOCK DATA — Phase 1 UI prototype only. Do not import from production services.
// Since 4.6 the student layout uses none of it (real identity; no level/XP until those APIs
// exist). It remains only as the sample student of the leaderboard prototype.
import { CkAvatarTheme } from '../shared/ui';

export interface MockCurrentStudent {
  readonly displayName: string;
  readonly firstName: string;
  readonly avatarTheme: CkAvatarTheme;
  readonly level: number;
  readonly xp: number;
  readonly xpForNextLevel: number;
  readonly unreadNotifications: number;
}

export const MOCK_CURRENT_STUDENT: MockCurrentStudent = {
  displayName: 'Aziza K.',
  firstName: 'Aziza',
  avatarTheme: 'fox',
  level: 7,
  xp: 2340,
  xpForNextLevel: 3000,
  unreadNotifications: 3,
};
