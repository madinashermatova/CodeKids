# CodeKids Academy

A gamified programming-education platform for children and teenagers: video lessons,
mandatory quizzes, coding games, XP, levels, rewards and leaderboards.

> Status: **Phase 1 — Architecture & design system** (in progress). See
> [docs/DEVELOPMENT_PLAN.md](docs/DEVELOPMENT_PLAN.md).

## Repository layout

```
frontend/          Angular application (student + admin UI)
backend/           NestJS REST API (added in Phase 2)
packages/shared/   Shared TypeScript API contract types (added with the backend)
docs/              Specification, architecture, database, API, design system, plan
```

npm workspaces manage all apps from the repository root.

## Requirements

- Node.js 22+ (developed on 24.x), npm 10+
- PostgreSQL 17+ (needed from Phase 2)

## Getting started

```bash
npm install            # installs all workspaces
npm run start:frontend # http://localhost:4200
npm run build:frontend
npm run test:frontend
```

## Documentation

| Doc | Purpose |
|---|---|
| [CLAUDE.md](CLAUDE.md) | AI development rules |
| [docs/PROJECT_SPEC.md](docs/PROJECT_SPEC.md) | Product requirements |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Technical architecture |
| [docs/DATABASE.md](docs/DATABASE.md) | Data model |
| [docs/API.md](docs/API.md) | API conventions and endpoints |
| [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) | Design tokens and UI standards |
| [docs/DEVELOPMENT_PLAN.md](docs/DEVELOPMENT_PLAN.md) | Phases and task status |
| [docs/CHANGELOG.md](docs/CHANGELOG.md) | Notable changes |
