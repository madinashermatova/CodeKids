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
