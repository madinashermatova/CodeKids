# CodeKids Academy

A gamified programming-education platform for children and teenagers: video lessons,
mandatory quizzes, coding games, XP, levels, rewards and leaderboards.

> Status: **Phase 9 — Analytics & polish** (admin analytics built, awaiting acceptance); next:
> Phase 10 — Security, testing & deployment. See
> [docs/DEVELOPMENT_PLAN.md](docs/DEVELOPMENT_PLAN.md).

## Repository layout

```
frontend/          Angular application (student + admin UI)
backend/           NestJS REST API
packages/shared/   Shared TypeScript API contract types (added with the backend)
docs/              Specification, architecture, database, API, design system, plan
```

npm workspaces manage all apps from the repository root.

## Requirements

- Node.js 22+ (developed on 24.x), npm 10+
- PostgreSQL 17+ with a role that has `CREATEDB` (Prisma's shadow database)

## Getting started

```bash
npm install            # installs all workspaces
cp backend/.env.example backend/.env   # then edit; never commit .env
npm run prisma:migrate --workspace backend   # create/update the local database schema
npm run db:seed --workspace backend          # create the SUPER_ADMIN (SEED_* values in backend/.env; passwords ≥ 12 characters)
npm run db:seed:demo --workspace backend     # LOCAL DEV ONLY: demo.admin / Demo-Admin-2026! and demo.student / Demo-Student-2026 (public passwords; refused in production or on a non-local database; admin only if no SUPER_ADMIN exists yet)
# then sign in at http://localhost:4200/login with the SEED_* username/password
npm run xp:backfill --workspace backend        # Phase 6 one-off XP backfill: dry run; add -- --apply to write

npm run start:backend  # API on http://localhost:3000/api/v1 (watch mode)
npm run start:frontend # http://localhost:4200 — proxies /api to the backend

npm run build:backend
npm run build:frontend
npm run test:backend                   # unit tests
npm run test:e2e --workspace backend   # HTTP + DB tests (uses a separate <db>_test database)
npm run test:frontend
```

## Documentation

| Doc | Purpose |
|---|---|
| [CLAUDE.md](CLAUDE.md) | AI development rules |
| [docs/PROJECT_SPEC.md](docs/PROJECT_SPEC.md) | Product requirements |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Technical architecture |
| [docs/DATABASE.md](docs/DATABASE.md) | Data model |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Deployment guide and runbook (written, not yet executed) |
| [docs/API.md](docs/API.md) | API conventions and endpoints |
| [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) | Design tokens and UI standards |
| [docs/DEVELOPMENT_PLAN.md](docs/DEVELOPMENT_PLAN.md) | Phases and task status |
| [docs/CHANGELOG.md](docs/CHANGELOG.md) | Notable changes |

> Note: `npm run build:backend` empties `backend/dist`, which the running `start:backend` watch
> server uses — restart the dev server after a production build. `db:seed` compiles into
> `backend/dist-seed` and is safe to run while the dev server is up.
