# Development Plan

Legend: ✅ done · 🔄 in progress · ⏸ awaiting approval · ⬜ not started

## Current status

**Phase 1 — Architecture & design system: 🔄 in progress** (approved 2026-12-12, with
decisions D1–D4: local PostgreSQL, git init, Prisma 7.x, npm-workspaces monorepo).
Last completed task: 1.8 Student layout shell. Next task: 1.9 Screen 1 — Student Dashboard.

## Phase 0 — Project audit ✅
- ✅ 0.1 Inspect repository and environment (repo empty; no Postgres/Docker; Node 24, ng 22)
- ✅ 0.2 Record specification and AI rules (`docs/PROJECT_SPEC.md`, `CLAUDE.md`)
- ✅ 0.3 Audit report (`docs/AUDIT_REPORT.md`)

## Phase 1 — Architecture & design system 🔄
Part A — foundations
- ✅ 1.1 `git init`, `.gitignore`, root npm-workspaces `package.json`, README skeleton
- ✅ 1.2 `docs/ARCHITECTURE.md` (modules, data flow, auth strategy, video-progress strategy)
- ✅ 1.3 `docs/DATABASE.md` (entity model, relations, indexes, constraints) — ⏸ review before first migration
- ✅ 1.4 `docs/API.md` conventions (REST paths, error format, pagination, auth headers)
- ✅ 1.5 Scaffold Angular app (standalone, SCSS, routing) — builds clean
- ✅ 1.6 Design tokens, typography (self-hosted fonts, Uzbek glyph check), `docs/DESIGN_SYSTEM.md`
- ✅ 1.7 Core UI components (button, card, progress bar, badge, avatar, stat tile, sidebar)
- ✅ 1.8 Student layout shell (sidebar + mobile nav)

Part B — prototype (frontend only, labelled mock data in `features/*/mock/`)
- ⬜ 1.9 Screen 1: Student Dashboard
- ⬜ 1.10 Screen 2: Video Lesson + Quiz
- ⬜ 1.11 Screen 3: Leaderboard
- ⬜ 1.12 Responsive + reduced-motion + accessibility pass; present for approval ⏸

## Phase 2 — Authentication & core foundation ⬜
Backend scaffold (NestJS), Prisma + Postgres, User model + migration, admin seed, login /
refresh / logout, guards, RBAC, rate limiting, frontend auth service, interceptor, login page,
route guards, role-based navigation, access tests.

## Phase 3 — Admin panel ⬜
Admin layout, dashboard, student CRUD + activation + password reset, course/module/lesson
CRUD with ordering and publish state, video library, quiz/question management, audit log.

## Phase 4 — Student platform ⬜
Dashboard on real data, course catalog, course details with prerequisites, lesson navigation,
video player with server-validated progress, profile.

## Phase 5 — Quiz engine ⬜
Quiz delivery, server grading, 3-attempt sets, 80% pass, rewatch unlock, results and
explanations, full scenario tests.

## Phase 6 — Gamification ⬜
XP ledger, levels, achievements, badges, rewards, daily missions, avatar customisation.

## Phase 7 — Leaderboard ⬜
Ranking formula proposal ⏸ → overall/weekly/monthly/course boards, tie-breakers, privacy.

## Phase 8 — Coding games ⬜
First Blockly-based game prototype with constrained client-side interpreter ⏸.

## Phase 9 — Analytics & polish ⬜
## Phase 10 — Security, testing & deployment ⬜
