# Design System

Direction: **Blue & White + Friendly 3D + Gamification UI** — premium SaaS clarity with warm,
game-like reward moments. Blue/white dominate; accents appear only for status and rewards.

Source of truth: `frontend/src/styles/_tokens.scss`. Components use `var(--ck-…)` tokens only —
**no literal colours, radii, shadows or durations in component styles.**

## Colour

| Token | Value | Use |
|---|---|---|
| `--ck-color-primary` | `#2563EB` | Primary actions, active nav, progress |
| `--ck-color-ink` | `#172554` | Deep navy hero panels, strong headings on light blue |
| `--ck-color-accent` | `#60A5FA` | Secondary highlights, gradients with primary |
| `--ck-color-primary-soft` | `#EFF6FF` | Selected rows, soft chips, icon wells |
| `--ck-color-surface` | `#FFFFFF` | Cards |
| `--ck-color-bg` | `#F8FAFC` | Page background |
| `--ck-color-text` | `#0F172A` | Body text |
| `--ck-color-text-muted` | `#64748B` | Secondary text |
| `--ck-color-success` | `#22C55E` | Passed, completed, correct |
| `--ck-color-reward` | `#FBBF24` | XP, coins, gold medals, streaks |
| `--ck-color-danger` | `#FB7185` | Incorrect answers, locked, errors |
| `--ck-color-magic` | `#8B5CF6` | Achievements, rare rewards |
| `--ck-color-info` | `#06B6D4` | Coding games, info |

Tints (`--ck-tint-*`) are 12–16% mixes of an accent over white for chip/icon backgrounds.

Contrast (WCAG, computed): white on `#2563EB` 5.17:1 ✅ AA · `#64748B` on white 4.76:1 ✅ AA,
on `#F8FAFC` 4.55:1 ✅ AA · navy on gold 8.8:1 ✅ · white on violet 4.23:1 (large text only) ·
gold 1.67, green 2.28, coral 2.69, cyan 2.43 on white ❌. Therefore gold/green/coral/cyan are
**never** text colours on white — they are fills with navy/dark text, or icon/bar colours that
always sit next to a text label.

## Typography

| Role | Font | Token |
|---|---|---|
| Headings, nav, buttons, big numbers | Plus Jakarta Sans (variable) | `--ck-font-display` |
| Body, forms, tables, statistics | Inter (variable) | `--ck-font-body` |
| Code snippets | System monospace | `--ck-font-mono` |

Self-hosted via `@fontsource-variable/*` (OFL-1.1); no Google Fonts request at runtime.

**Glyph coverage check (2026-12-12)** against the packaged unicode ranges:
- Uzbek Latin `Oʻ oʻ Gʻ gʻ` (U+02BB modifier letter turned comma) and `ʼ` (U+02BC): ✅ both fonts.
- Russian basic Cyrillic (U+0400–045F): ✅ Inter · ❌ **Plus Jakarta Sans** (only Cyrillic-ext).
  Mitigation: `--ck-font-display` lists Inter second, so Cyrillic headings fall back per glyph to
  Inter. To revisit when the Russian locale ships (options: accept fallback, or choose a display
  font with full Cyrillic such as Manrope or Onest — requires approval).

Scale (16px base): xs 12 · sm 14 · md 16 · lg 18 · xl 22 · 2xl 28 · 3xl 34.
h1 34/800 · h2 28/700 · h3 22/700 · h4 18/600. Numbers use `.ck-num` (tabular figures).

## Spacing, radius, elevation

- Spacing: 4px grid, `--ck-space-1` (4px) … `--ck-space-12` (48px).
- Radius: controls 12px (`--ck-radius-control`), cards 18px (`--ck-radius-card`), pills 999px.
- Shadows: soft, navy-tinted `sm / md / lg`; `--ck-shadow-primary` only for the main CTA.
- Cards: white surface, 1px `--ck-color-border`, `--ck-shadow-sm`, padding `--ck-space-6`.

## Motion

150 / 200 / 250ms (`--ck-duration-fast/base/slow`), `--ck-ease-out` for UI, `--ck-ease-spring`
only for reward moments (XP pop, badge unlock). `prefers-reduced-motion: reduce` sets all
durations to 0 globally.

## Breakpoints

`sm 640 · md 768 · lg 1024 · xl 1280` via `@use 'breakpoints' as bp; @include bp.up(lg) {…}`.
Student layout: sidebar ≥ lg, bottom tab bar below lg.

## Icons

`@lucide/angular` (ISC). Default size 20px, stroke 2 (1.75 at ≥24px). Icons inherit
`currentColor`. Icon-only buttons always have an `aria-label`. No emoji as UI icons.

## Components (shared/ui)

Location: `frontend/src/app/shared/ui/` (barrel `index.ts`). All standalone, OnPush,
signal inputs, token-only styles. Shared tone type `CkTone` =
`primary | success | reward | danger | magic | info | neutral` (Sass mixin `tones.host-classes`).

| Component | Selector | Inputs | Notes |
|---|---|---|---|
| Button | `button[ckButton]`, `a[ckButton]` | `variant` primary/secondary/ghost/reward · `size` sm/md/lg · `block` | Keeps native element semantics; 36/44/52px heights |
| Card | `ck-card` | `padding` none/sm/md/lg · `interactive` | 18px radius, hover lift when interactive |
| ProgressBar | `ck-progress-bar` | `value`* · `max` · `label`* · `tone` · `size` | `role=progressbar`, value clamped to [0,max] |
| Badge | `ck-badge` | `tone` | Pill label |
| Avatar | `ck-avatar` | `name`* · `theme` · `size` sm/md/lg/xl · `level` | `role=img` with label; **placeholder art** |
| StatTile | `ck-stat-tile` | `icon`* · `label`* · `value`* · `hint` · `tone` | Icon well + label + big number |

Global helpers (`_base.scss`): `.ck-icon-btn` (44px square icon button, needs `aria-label`),
`.ck-num` (tabular figures), `.ck-muted`, `.ck-visually-hidden`.

## Student layout

`layout/student-layout` (shell, top bar, bottom tab bar) + `layout/student-sidebar`.
- ≥1024px: sticky 256px sidebar with nav and level card.
- <1024px: menu button opens the sidebar as a drawer (scrim click / Esc / navigation closes it);
  bottom tab bar with 5 items using short labels (full label as `aria-label`).
- Skip-to-content link; active link has `aria-current="page"`; page title from route
  `data.title`.

## Illustrations

Original only. Phase 1 uses original SVG/CSS avatars and reward shapes as placeholders; the
final 3D asset pipeline is a later decision.
