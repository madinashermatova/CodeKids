// ⚠️ MOCK DATA — Phase 1 UI prototype only. Do not import from production services.
// Since 2.7 the layout shows the real signed-in identity (CurrentIdentity); only the progress
// fields (level, XP, notifications) are still used there, until the progress APIs exist.
// The identity fields remain only as the sample student inside other mock files.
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
