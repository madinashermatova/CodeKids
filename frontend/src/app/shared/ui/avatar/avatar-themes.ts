// Plain data (no Angular, no icons) so core/auth can import it without growing the initial bundle.

/** Avatar themes from docs/PROJECT_SPEC.md §5. */
export type CkAvatarTheme =
  | 'robot'
  | 'coder-boy'
  | 'coder-girl'
  | 'fox'
  | 'cat'
  | 'astronaut'
  | 'dragon';

/** Every theme, in picker order, with a child-friendly label. */
export const CK_AVATAR_THEMES: readonly { readonly theme: CkAvatarTheme; readonly label: string }[] = [
  { theme: 'robot', label: 'Robot' },
  { theme: 'coder-boy', label: 'Coder boy' },
  { theme: 'coder-girl', label: 'Coder girl' },
  { theme: 'fox', label: 'Fox' },
  { theme: 'cat', label: 'Cat' },
  { theme: 'astronaut', label: 'Astronaut' },
  { theme: 'dragon', label: 'Dragon' },
];
