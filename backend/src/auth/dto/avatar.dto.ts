import { IsIn } from 'class-validator';

/** Avatar themes from docs/PROJECT_SPEC.md §5 (same list as the frontend CkAvatarTheme). */
export const AVATAR_THEMES = ['robot', 'coder-boy', 'coder-girl', 'fox', 'cat', 'astronaut', 'dragon'] as const;
export type AvatarTheme = (typeof AVATAR_THEMES)[number];

/** PUT /me/avatar — the only profile field a student may change (P4-6). */
export class AvatarDto {
  @IsIn(AVATAR_THEMES)
  theme!: AvatarTheme;
}
