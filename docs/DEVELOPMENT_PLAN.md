# Development Plan

Legend: ✅ done · 🔄 in progress · ⏸ awaiting approval · ⬜ not started

## Current status

**Phase 1 — Architecture & design system: ✅ done** (approved 2026-12-12 with decisions D1–D4;
screens accepted by the Product Owner 2026-12-14).
**Phase 2 — Authentication & core foundation: ✅ done** (accepted by the Product Owner 2026-12-14)
(approved 2026-12-14 with decisions P2-1 auth strategy, P2-2 dependencies, P2-3 first migration,
P2-4 dev-only demo student). All tasks 2.1–2.8 done.
**Phase 3 — Admin panel: ⏸ plan awaiting approval.**

## Phase 0 — Project audit ✅
- ✅ 0.1 Inspect repository and environment (repo empty; no Postgres/Docker; Node 24, ng 22)
- ✅ 0.2 Record specification and AI rules (`docs/PROJECT_SPEC.md`, `CLAUDE.md`)
- ✅ 0.3 Audit report (`docs/AUDIT_REPORT.md`)

## Phase 1 — Architecture & design system ✅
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
- ✅ 1.9 Screen 1: Student Dashboard
- ✅ 1.10 Screen 2: Video Lesson + Quiz (simulated playback, mock quiz server)
- ✅ 1.11 Screen 3: Leaderboard (placeholder XP ordering; final formula pending approval)
- ✅ 1.12 Responsive + reduced-motion + accessibility pass — Phase 1 approved 2026-12-14

## Phase 2 — Authentication & core foundation ✅
Decisions (approved 2026-12-14): P2-1 auth per `ARCHITECTURE.md` §5 (+ Origin check on refresh) ·
P2-2 NestJS 12, Prisma 7.10 + adapter-pg, argon2, @nestjs/jwt (no Passport), throttler,
class-validator, cookie-parser, helmet, @nestjs/config, Jest · P2-3 first migration = identity
tables in `DATABASE.md` · P2-4 dev-only demo student seed behind `SEED_DEMO_STUDENT`.
- ✅ 2.1 `backend/` NestJS workspace: env validation, helmet, validation pipe, error envelope,
  request id, `GET /api/v1/health`, Angular dev proxy
- ✅ 2.2 Prisma 7 schema (User, StudentProfile, Session, AuditLog) + first migration
- ✅ 2.3 SUPER_ADMIN seed from env (+ dev-only demo student)
- ✅ 2.4 Auth endpoints: login, refresh (rotation + reuse detection), logout, me
- ✅ 2.5 `@Roles`/RolesGuard, login rate limit (throttler), audit log review (default-deny guard + `@Public` + login audit already done in 2.4)
- ✅ 2.6 Frontend auth service, interceptors, route guards, session restore (guards wired to routes in 2.7)
- ✅ 2.7 Login page, logout, role-based navigation, `/me` replaces mock student
- ✅ 2.8 Access tests (route inventory, token forgery, secret leakage, cross-tab logout), docs, report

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
