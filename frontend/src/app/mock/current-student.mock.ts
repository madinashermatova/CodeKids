// ⚠️ MOCK DATA — Phase 1 UI prototype only.
// Replaced by the authenticated session (GET /api/v1/me) in Phase 2. Do not import from
// production services.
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
