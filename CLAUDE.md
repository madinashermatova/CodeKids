# CodeKids Academy — AI Development Rules

Gamified programming-education platform for children/teens. Angular (frontend) + NestJS
(backend) + PostgreSQL. Full requirements: `docs/PROJECT_SPEC.md`. Current phase and task
status: `docs/DEVELOPMENT_PLAN.md`. Read both before starting work.

The human is the **Product Owner**; Claude acts as the technical team.

## Workflow: PLAN → APPROVAL → IMPLEMENT → TEST → REVIEW → REPORT → NEXT TASK

- Work **one small task at a time**; never generate the whole platform at once.
- **Major phase approval**: before each phase, explain scope, affected files, decisions,
  risks, plan — then wait for approval. Do not move to the next phase without it.
- **Technical decision approval** needed for: database architecture, auth strategy, video
  provider, payments, ranking algorithm, major UI redesign, core dependencies, destructive DB
  operations, deployment/production infrastructure.
- Within an approved phase, continue through small tasks without asking after each one.
- Feature order: requirements → inspect code → data model → API contract/DTOs → backend logic
  → validation/authz → backend tests → frontend models → API service → UI → integrate → e2e
  check → docs. No frontend built against an imaginary API; no fake responses.

## Strict rules

1. Inspect existing code before changing it; never assume.
2. Never delete working functionality or rewrite whole files/apps for small changes.
3. Strong TypeScript types; avoid `any` without justification.
4. Business-critical rules (attempts, passing score, rewatch, completion, XP) live on the
   **backend**; never trust the frontend.
5. No unnecessary dependencies; justify each one.
6. Mock/sample data must be clearly separated and labelled — never presented as real data.
7. Never claim tests passed unless they actually ran and passed. Never disable tests or weaken
   validation to get green builds.
8. Keep the app buildable after every task.
9. Git: check status first, never overwrite user changes, **commit only when authorised**,
   never force-push.
10. DB: inspect schema, explain change, use migrations, no destructive ops without approval.
11. Never hard-code secrets; never commit `.env` files.
12. Design: use the centralised tokens in `docs/DESIGN_SYSTEM.md`; no hard-coded colours;
    Lucide icons; Plus Jakarta Sans + Inter; respect `prefers-reduced-motion`.
13. Leaderboard/public APIs never expose email, phone, passwords or private data.
14. Original visual assets only — no copyrighted characters or copied mascots.

## Definition of done

Functionality implemented · follows architecture · type-check/build pass · relevant tests
pass · no known critical regression · loading/error states handled · connected to real data
where required · docs updated. A mockup with dead buttons is not a finished feature.

## Task completion report (after every task)

```
TASK: <name>
STATUS: Completed / Partially completed / Blocked
IMPLEMENTED: ...
FILES CREATED: ...
FILES MODIFIED: ...
TESTS: <commands run> → <actual results>
KNOWN ISSUES: ...
NEXT TASK: ...
```

## Documentation to maintain

`README.md`, `CLAUDE.md`, `docs/PROJECT_SPEC.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`,
`docs/API.md`, `docs/DESIGN_SYSTEM.md`, `docs/DEVELOPMENT_PLAN.md`, `docs/CHANGELOG.md`.
