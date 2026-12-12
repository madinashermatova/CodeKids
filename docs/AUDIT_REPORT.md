# Phase 0 — Project Audit Report

Date: 2026-12-12 · Status: **awaiting Product Owner approval**

## 1. Current project structure

`D:\CodeKids-Academy` was **completely empty** at audit time (no files, no hidden files).
- Not a git repository.
- No frontend, backend, database, auth, components, styles, tests or build config.
- No earlier phase or task had been completed, so there was nothing to preserve or resume.

Files created during this audit (documentation only, no code):
`CLAUDE.md`, `docs/PROJECT_SPEC.md`, `docs/AUDIT_REPORT.md`, `docs/DEVELOPMENT_PLAN.md`,
`docs/CHANGELOG.md`.

## 2. Development environment

| Tool | Status |
|---|---|
| Node.js | 24.16.0 ✅ |
| npm | 11.13.0 ✅ |
| Angular CLI (global) | 22.1.2 ✅ (latest `@angular/core` on npm: 22.3.3) |
| NestJS CLI | not installed (can use `npx @nestjs/cli`, latest `@nestjs/core` 12.6.3) |
| Git | 2.54 ✅ (repo not initialised) |
| PostgreSQL | **not installed** (`psql` missing, no `C:\Program Files\PostgreSQL`) ❌ |
| Docker | **not installed** ❌ |
| OS / shell | Windows 10 Pro, PowerShell + Git Bash |

## 3. Problems and risks

| # | Risk | Impact | Mitigation |
|---|---|---|---|
| R1 | No PostgreSQL available | Blocks Phase 2 onward (backend + migrations) | Decision D1 below |
| R2 | No version control | No history/rollback; risky for incremental AI work | Decision D2 — `git init` + `.gitignore` before any code |
| R3 | Prisma `latest` tag on npm is a **release candidate** (8.0.0-rc.43); stable is 7.x | Unstable ORM if installed blindly | Pin a stable major (Decision D3) |
| R4 | Angular 22 / NestJS 12 are very recent majors | Some third-party libs (Blockly wrappers, Lucide Angular, chart libs) may lag | Verify compatibility per library before adding; prefer framework-agnostic libs |
| R5 | Video provider not chosen | Lesson/video features need a provider reference | Build a provider-agnostic `Video` model; start with a free option (YouTube unlisted / self-hosted MP4 in dev) pending approval |
| R6 | Server-validated watch progress is hard to make tamper-proof | Students could fake "watched" | Heartbeat-based segment tracking with server-side plausibility checks (rate vs. wall-clock), proposed in Phase 1 |
| R7 | Original 3D-style assets needed (avatars, badges, mascot) | No asset source yet | Phase 1 uses original SVG/CSS-based placeholders; final 3D asset pipeline is a separate decision |
| R8 | Children's data | Privacy obligations | Minimal PII, no email required for students (username login), leaderboard uses public display names only |

## 4. Missing functionality

Everything in `docs/PROJECT_SPEC.md` — the project is greenfield.

## 5. Recommended architecture

**Monorepo with npm workspaces** (single repo, independent apps):

```
codekids-academy/
├─ frontend/        Angular 22, standalone, SCSS, signals, zoneless-ready
├─ backend/         NestJS 12, REST, modular
├─ packages/
│  └─ shared/       Shared TypeScript API contract types (DTO shapes, enums)
├─ docs/
└─ CLAUDE.md, README.md
```

Rationale: one place for docs and contracts; shared types keep frontend and backend API
contracts in sync; no extra tooling (Nx/Turbo) needed at this size.

Key technical proposals (details finalised in Phase 1, each needs approval):

- **ORM — Prisma (stable 7.x)**: typed client, readable schema file, solid migrations.
  Alternative: Drizzle (lighter, SQL-like) or TypeORM (Nest-native but weaker typing).
- **Auth**: username + password; Argon2id hashing; short-lived JWT access token in memory +
  rotating refresh token in an **httpOnly, Secure, SameSite=Strict cookie**, stored hashed in
  DB so admin deactivation/reset revokes sessions immediately. Single SUPER_ADMIN seeded from
  environment variables; no registration endpoints exist at all.
- **Security baseline**: `helmet`, `@nestjs/throttler` (strict on login), global
  `ValidationPipe` (whitelist + forbidNonWhitelisted), strict CORS origin, audit-log table.
- **Quiz integrity**: attempts created and graded only server-side inside a transaction;
  answers never sent to client before submission; unique constraints on attempt numbers.
- **XP**: append-only `XpTransaction` ledger with a unique `(studentId, sourceType, sourceId)`
  key so the same event can never award XP twice.
- **i18n**: Angular built-in i18n or `@ngx-translate`-style runtime keys — decision in Phase 1;
  all UI strings go through translation keys from day one.
- **Design tokens**: CSS custom properties in `frontend/src/styles/_tokens.scss`.
- **Fonts**: self-hosted Plus Jakarta Sans + Inter (both cover Latin Extended incl. U+02BB
  needed for Uzbek Latin — to be verified with a glyph test page in Phase 1).

## 6. Proposed development sequence

See `docs/DEVELOPMENT_PLAN.md`. Summary: follow the spec's phases 1→10 in order, with
Phase 1 split into an architecture half (docs + decisions) and a prototype half (three
student screens, frontend only, clearly labelled mock data).

## 7. Decisions needed from the Product Owner

- **D1 — PostgreSQL for development**:
  (a) install PostgreSQL 17/18 locally on Windows (recommended: simplest, free, offline);
  (b) install Docker Desktop and run Postgres in a container;
  (c) a free hosted dev database (e.g. Neon/Supabase free tier).
- **D2 — Git**: may I run `git init` and add a `.gitignore` (no commits without your approval)?
- **D3 — ORM**: approve Prisma 7.x (stable), or prefer another?
- **D4 — Repo layout**: approve the npm-workspaces monorepo above?
