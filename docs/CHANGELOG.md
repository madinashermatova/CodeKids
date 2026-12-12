# Changelog

## 2026-12-12 — Phase 0
- Audited repository: directory was empty (greenfield). See `docs/AUDIT_REPORT.md`.
- Added `CLAUDE.md` (AI development rules), `docs/PROJECT_SPEC.md` (product spec),
  `docs/DEVELOPMENT_PLAN.md`, `docs/AUDIT_REPORT.md`, this changelog.
- No code, dependencies or configuration added.

## 2026-12-12 — Phase 1 (part A)
- Phase 1 approved; decisions: local PostgreSQL install, git, Prisma 7.x, npm-workspaces monorepo.
- `git init` (branch `main`, no commits), root `.gitignore`, root `package.json` (workspaces), `README.md`.
- Added `docs/ARCHITECTURE.md`, `docs/DATABASE.md` (proposal), `docs/API.md` (conventions).
- Scaffolded `frontend/` — Angular 22.1, standalone, zoneless, SCSS, routing, Vitest, prefix `ck`.
  Replaced the CLI welcome page with a bare `<router-outlet />`.

## 2026-12-12 — Phase 1 (tasks 1.6–1.8)
- Dependencies: `@fontsource-variable/plus-jakarta-sans` 5.3.1, `@fontsource-variable/inter`
  5.3.1 (OFL, self-hosted fonts), `@lucide/angular` 1.91.0 (ISC; the older `lucide-angular`
  package only supports Angular ≤21).
- Design tokens (`styles/_tokens.scss`), base styles, breakpoints and tone mixins; global
  reduced-motion handling. `docs/DESIGN_SYSTEM.md` with computed WCAG contrast ratios.
- Font check: Uzbek `ʻ` (U+02BB) supported by both fonts; Plus Jakarta Sans lacks basic
  Cyrillic → display stack falls back to Inter for Russian.
- Shared UI: Button, Card, ProgressBar, Badge, Avatar (placeholder art), StatTile + tests.
- Student layout shell: sidebar/drawer, top bar, bottom tab bar, skip link; prototype routes with
  a "coming soon" page per section; mock current student in `src/app/mock/`.
- Root `test:frontend` now runs once (`--watch=false`). `.claude/launch.json` for the dev server.
