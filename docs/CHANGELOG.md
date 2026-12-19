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

## 2026-12-12 — Phase 1 (task 1.9)
- Screen 1 — Student Dashboard (`features/student-dashboard/`) on labelled mock data: hero with
  greeting, streak and level progress; continue-learning card; stats row; weekly activity chart
  (CSS only); daily missions; leaderboard preview; recent achievement medallions; coding games
  entry. Responsive (stacked < 1280px).
- Draft dashboard view models (future `GET /api/v1/me/dashboard`).
- Original SVG mascot (`shared/illustrations/mascot`).
- Leaderboard feature started: public-only `LeaderboardEntry` model and reusable
  `li[ckLeaderboardRow]` (reused by screen 3).
- 9 new unit tests (22 total).

## 2026-12-12 — Phase 1 (task 1.10)
- Screen 2 — Video Lesson + Quiz at `/lessons` (replaces the coming-soon page).
- `features/lessons`: lesson/outline models, `WatchTracker` (segment-based coverage, seek never
  credits, watch cycles), simulated video player, lesson info, module outline, lesson page.
- `features/quizzes`: quiz models (no correctness data in questions), `QuizGateway` +
  `QuizSession` UI state, question / result / panel components.
- ⚠️ MOCK: `lessons/mock/lesson.mock.ts`, `quizzes/mock/mock-quiz-server.ts` (in-memory stand-in
  mirroring the Phase 5 rules: 80% pass, 3 attempts per round, lock → rewatch → new round, XP once).
- Correct answers/explanations revealed only after passing; failed attempts get hints.
- Tests: `lessons/lesson.spec.ts` (tracker, mock server rules, quiz session, page).

## 2026-12-12 — Phase 1 (task 1.11)
- Screen 3 — Leaderboard at `/leaderboard` (replaces the coming-soon page): period and course
  filters, top-3 podium, rankings list, "Your position" card, empty state, ranking note.
- Leaderboard models: `LeaderboardPeriod`, `LeaderboardQuery`, `LeaderboardStanding`,
  `LeaderboardResult` (public fields only).
- ⚠️ MOCK: `leaderboard/mock/leaderboard.mock.ts` — 18 sample students; placeholder ordering by
  period XP (not the approved algorithm).
- `li[ckLeaderboardRow]`: optional achievement indicator; "(you)" no longer truncates (also fixes
  the dashboard preview).
- Tests: `leaderboard/leaderboard.spec.ts`.

## 2026-12-12 — Phase 1 (task 1.12)
- Audit of all three screens at 375 / 768 / 1440 px (overflow, headings, accessible names,
  tap targets, text contrast, focus visibility, keyboard drawer flow).
- Fixed: `ckButton` focus ring was hidden by variant shadows → 3px outline.
- Fixed: muted text contrast on tinted cards (4.3:1) → `--ck-color-text-muted` = slate-600.
- Fixed: mobile drawer focus management (focus in, `inert` background, focus return,
  `role="dialog"`/`aria-modal`, auto-close on desktop resize); nav landmarks labelled.
- Fixed: "See all" / breadcrumb links below 24px tap height.
- Rewatch scroll respects `prefers-reduced-motion`.
- Layout spec extended (focus + inert).

## 2026-12-14 — Phase 2 (task 2.1)
- Phase 1 accepted; Phase 2 plan approved (P2-1…P2-4).
- `backend/` workspace: NestJS 12.6, `@nestjs/config`, helmet, class-validator /
  class-transformer; dev: Nest CLI 12, Jest 30 + ts-jest, supertest, TypeScript 6.
- Validated env (`NODE_ENV`, `PORT`, `FRONTEND_ORIGIN`), `backend/.env.example`.
- `/api/v1` prefix, request ids, error envelope filter (no internals leaked), strict
  validation pipe, `GET /api/v1/health`.
- Angular dev proxy `/api` → `:3000`; root scripts `start:backend`, `build:backend`, `test:backend`.
- Tests: `config/env.validation.spec.ts`, `test/app.e2e-spec.ts`.
- `npm audit`: 0 production vulnerabilities; 19 moderate/low in dev-only tooling
  (minimatch via Nest CLI / Jest) — not shipped, left for upstream fixes.

## 2026-12-14 — Phase 2 (task 2.2)
- Dependencies: `@prisma/client` + `@prisma/adapter-pg` 7.10.1, `pg` 8; dev `prisma` 7.10.1, `@types/pg`.
- `backend/prisma.config.ts`, `prisma/schema.prisma` (User, StudentProfile, Session, AuditLog),
  migration `20261214050420_identity` with manual constraints (citext, single SUPER_ADMIN,
  CHECKs, append-only audit trigger). Applied to the local database.
- `DatabaseModule` / `PrismaService`; `/api/v1/health` checks the database (503 when down).
- `DATABASE_URL` required and validated (never echoed); `.env.example` updated.
- Generated client git-ignored; `postinstall`/`prebuild` run `prisma generate`.
- Tests: `test/db-constraints.e2e-spec.ts` (real DB, rolled-back transactions).
- `npm audit`: 3 high in `effect` 3.20.0, pinned by the Prisma **CLI** (dev tool, config
  parsing only; not loaded by the running API). Waiting for an upstream Prisma release.

## 2026-12-14 — Phase 2 (task 2.3)
- Dependency: `argon2` 0.45 (approved in P2-2; prebuilt binary, no build tools needed).
- `PasswordHasher` (argon2id), password policy, `readSeedConfig` (env validation that never
  echoes values), idempotent `seedIdentity` (single admin, dev-only labelled demo student,
  audit log entries), script `npm run db:seed --workspace backend` (compiles to `dist-seed/`
  so it does not disturb the dev server).
- `.env.example`: `SEED_ADMIN_*`, `SEED_DEMO_STUDENT*` placeholders (no values).
- Tests: password policy, hasher, seed config (unit); seed against the real DB in
  rolled-back transactions (e2e). Shared `test/support/test-db.ts`.

## 2026-12-14 — Phase 2 (task 2.4)
- Dependencies: `@nestjs/jwt` 12, `cookie-parser` 1.4 (+ `@types/cookie-parser`), approved in P2-2.
- Endpoints: `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /me`.
- Global default-deny `AccessTokenGuard` (+ `@Public()`, `@CurrentUser()`); health is public.
- Refresh rotation with reuse detection (10 s grace for concurrent tabs), absolute session
  expiry, Origin check on cookie endpoints, generic login errors with constant-time behaviour
  for unknown usernames, argon2 rehash on login, `AuditService` (login success/failure, logout,
  token reuse — never passwords or tokens).
- Env: `JWT_ACCESS_SECRET` (required, ≥ 32 chars), `ACCESS_TOKEN_TTL_SECONDS`,
  `REFRESH_TOKEN_TTL_DAYS`. A random development secret was generated into the local `.env`.
- Tests: e2e now run against a separate `<db>_test` database (created + migrated automatically);
  `test/auth.e2e-spec.ts` (17 cases).

## 2026-12-14 — Phase 2 (task 2.5)
- Dependency: `@nestjs/throttler` 6.8 (approved in P2-2).
- `@Roles()` + global `RolesGuard` after `AccessTokenGuard`; `/admin` controllers without
  `@Roles()` fail closed.
- Login/refresh/logout rate limits (IP + username 10/15 min, IP 100/15 min, session 60/min),
  kid-friendly `RATE_LIMITED` message.
- Env `TRUST_PROXY` (default 0) for correct client IPs behind a reverse proxy.
- Tests: `test/access-control.e2e-spec.ts`; test-only resettable throttler storage
  (`test/support/rate-limit.ts`).

## 2026-12-14 — Phase 2 (task 2.6)
- Frontend `core/`: `ApiError` + `apiErrorInterceptor`, `AuthApi` (real endpoints),
  `AuthService` (in-memory token, session restore at start-up, single-flight refresh, logout
  with cross-tab sync), `authInterceptor` (Bearer + one refresh/retry), `authGuard`,
  `roleGuard`, `guestGuard`, `safeReturnUrl`, `homeFor`.
- `app.config.ts`: `provideHttpClient` with interceptors, `provideAppInitializer` restore.
- No new dependencies. Tests: `core/auth/auth.spec.ts` (22 cases).

## 2026-12-14 — Phase 2 (task 2.7)
- Login page (`features/auth/login`): reactive form, child-friendly error copy per code,
  loading state, show/hide password, safe `returnUrl`, role-based landing.
- Routes guarded: `/login` (guest), `/admin` (super admin landing page — tools come in Phase 3),
  student area (student only).
- Sign out in the student sidebar/drawer and on the admin page.
- `CurrentIdentity` (`GET /me`): real name/avatar in the top bar, dashboard greeting and the
  leaderboard "you" row; progress numbers remain labelled sample data.
- Router scroll restoration (new page opens at the top — previously kept the old scroll).
- Tests: login page (9), layout auth cases (4). Verified in the browser against a backend on
  the `_test` database with generated test accounts (the dev database was not touched).

## 2026-12-14 — Phase 2 (task 2.8) — Phase 2 complete
- `backend/test/security-baseline.e2e-spec.ts` (14 tests): scans all registered routes and
  fails if the public allow-list changes; every non-public route returns 401 anonymously;
  rejects expired, wrong-issuer/audience, HS512, `alg: none`, unknown-user and dead-family
  tokens; login/refresh/`/me` responses contain no hashes or refresh token.
- Frontend: cross-tab sign-out tests (BroadcastChannel).
- `seed-identity` e2e suite resets the `_test` database before each case.
- Docs: public-route list corrected (health/login/refresh/logout), security test matrix in
  `ARCHITECTURE.md` §5.
- Phase 2 accepted by the Product Owner.

## 2026-12-14 — Phase 3 (task 3.1)
- Phase 3 plan approved with decisions P3-1…P3-7 (`DEVELOPMENT_PLAN.md`).
- Content schema + migration `20261214063000_content` (additive): Course, CoursePrerequisite,
  Module, Lesson, Video, Quiz, Question, AnswerOption with CHECK constraints (slug format,
  https-only URLs, provider-specific video refs, quiz limits, image alt text) and unique
  positions. SQL reviewed and approved by the Product Owner (P3-7); applied to the dev database
  (no drift, existing rows untouched). Test databases recreated from scratch.
- `test/content-constraints.e2e-spec.ts` (14 tests); test reset also truncates content tables.

## 2026-12-14 — Phase 3 (task 3.2)
- `AdminModule` with `/api/v1/admin/students`: list (pagination, search, status, sort), get,
  create, update, activate/deactivate (signs out at once), reset password. Child-friendly
  one-time generated passwords (`word-word-123`, 256-word list) or admin-typed passwords
  checked against the policy. Audit entries for every change (field names only).
- Search escapes LIKE wildcards (`%`, `_`) — found by the new tests.
- Tests: `test/admin-students.e2e-spec.ts` (20), `temporary-password.spec.ts` (4).

## 2026-12-14 — Phase 3 (task 3.3)
- `GET /api/v1/admin/dashboard`: real student and content counts + recent activity (display
  names only). E2E tests (3).
- Frontend: `AdminLayout` (sidebar / scrollable section bar, sign out), admin dashboard page
  with loading/error/retry, `AdminApi`. Students, Courses and Audit log routes show
  "coming soon" until 3.4 / 3.7 / 3.10. The 2.7 placeholder `AdminHome` was replaced.
- Frontend tests: admin area (7). Verified in the browser against the `_test` database with
  generated test accounts (desktop 1440px and mobile 375px, no console errors).

## 2026-12-14 — Phase 3 (task 3.4)
- Admin students UI on the real `/admin/students` API: list (search, status, sort,
  pagination in the URL), create (generated password shown once, or typed), detail (edit,
  deactivate/activate with confirmation, password reset). Server field errors (e.g.
  `USERNAME_TAKEN`, password policy) are shown next to the field.
- Global form styles `src/styles/_forms.scss`.
- Frontend tests: students (14). Verified in the browser against the `_test` database with
  generated test accounts (create, open, deactivate, filter; 1440px and 375px).

## 2026-12-15 — Phase 3 (task 3.5)
- Admin content API: courses (CRUD, catalogue order, prerequisites with cycle check), modules
  and lessons (create, edit, reorder in one transaction), publish/archive with requirements,
  delete only for never-published drafts (P3-2). Every change audited (`CONTENT_*`).
- Shared admin helpers `admin-common.ts` (actor, UUID path pipe).
- E2E tests: admin content (21). Security baseline covers the new routes (401 anonymously).

## 2026-12-15 — Phase 3 (task 3.6)
- `VideoProviderAdapter` with `MP4_URL` and `YOUTUBE` (youtube-nocookie) adapters (P3-1);
  link normalisation and playback descriptors, no calls to providers.
- `POST /admin/videos/preview`, `PUT|DELETE /admin/lessons/:id/video`; a published lesson's
  video is locked (`LESSON_PUBLISHED`). Audit `VIDEO_*`.
- Tests: unit 21 (adapters), e2e 7 (lesson videos).

## 2026-12-15 — Phase 3 (task 3.7)
- Admin courses UI: catalogue list with ↑/↓ order, new course (URL name follows the title),
  course page (status actions, modules and lessons tree with add/rename/reorder/publish/
  archive/delete, details, prerequisites), lesson page (details, objectives, video
  attach/replace/remove with live preview, quiz status).
- `features/admin/shared/form-errors.ts` (moved from students) gains `problemList()` for
  publish-requirement errors.
- Tests: 18 new frontend specs (`courses.spec.ts`); 118/118. Browser check on the test
  database with generated test accounts (1440px and 375px).

## 2026-12-15 — Phase 3 (task 3.8)
- Admin quiz API: quiz settings (defaults 80 % / 3 attempts), add / replace / delete /
  reorder questions with their options, per-type rules (`quiz-rules.ts`), 50-question cap.
  Locked while the lesson is published (`LESSON_PUBLISHED`). Audit `QUIZ_*`, `QUESTION_*`.
- Lesson publish, video and quiz writes now lock the lesson row (no publish/edit race).
- Tests: unit 8 (question rules), e2e 11 (quizzes); unit 50/50, e2e 135/135.

## 2026-12-15 — Phase 3 (task 3.9)
- Admin quiz editor on the lesson page: create quiz, rules, add / edit / reorder / delete
  questions for all six types, read-only when the lesson is published. The publish
  checklist updates without reloading the page.
- `quiz-api.ts` (frontend), `fieldIssues()` in `admin/shared/form-errors.ts`.
- Tests: 6 new frontend specs; 124/124. Browser check on the test database (create quiz,
  add an output-prediction question, publish → locked, archive → editable; 375px).

## 2026-12-15 — Phase 3 (task 3.10)
- `GET /admin/audit-logs` (filters: action, item type/id, actor, dates; paged, newest first,
  readable item names) and `GET /admin/audit-logs/filters`. Read-only.
- Admin audit log page replaces the "coming soon" placeholder.
- Tests: e2e 7 (142/142 in total), frontend 7 (131/131). Browser check on the test database.

## 2026-12-15 — Phase 3 (task 3.11) — Phase 3 complete
- `backend/test/admin-access.e2e-spec.ts` (4 tests): finds every `/admin` route from
  controller metadata and checks it is declared `SUPER_ADMIN`-only, answers 403 to a student
  before validation (nothing written), 401 to a deactivated admin, and that every admin `GET`
  returns 200 without hashes or tokens. Route scanner moved to `test/support/routes.ts`
  (shared with `security-baseline`).
- Docs: security test matrix extended for Phase 3, README and plan status.
- Results: backend unit 50/50, e2e 146/146 (14 suites); frontend 131/131; both builds pass.
- Phase 3 accepted by the Product Owner.

## 2026-12-15 — Phase 4 (task 4.1)
- Phase 4 plan approved with decisions P4-1…P4-7 (`DEVELOPMENT_PLAN.md`).
- Migration `20261215100000_progress` (additive): `LessonProgress`, `VideoWatchCycle`,
  enum `LessonProgressStatus`, CHECK constraints, RESTRICT foreign keys. SQL approved by the
  Product Owner, applied to the dev database.
- Tests: `progress-constraints` e2e (5); e2e 151/151.

## 2026-12-15 — Phase 4 (task 4.2)
- `backend/src/learning/`: `GET /courses`, `GET /courses/:slug`, `GET /lessons/:id` for
  students — published content only, lesson order lock (P4-3), prerequisite course lock (P4-4),
  `403 LESSON_LOCKED` with what to complete first; no answers, questions or provider refs.
- `lock-rules.ts` (pure, unit-tested).
- Tests: unit 55/55 (5 new), e2e 157/157 (6 new in `learning`).

## 2026-12-15 — Phase 4 (task 4.3)
- `POST /lessons/:id/video/heartbeat`, `GET /lessons/:id/video/progress`: server-credited
  watch segments (P4-2), watched → `VIDEO_WATCHED`, resume position, credited seconds.
- `learning/watch-rules.ts` (pure, unit-tested), injectable `Clock`.
- Admin: removing a video students have watched → `409 VIDEO_IN_USE`.
- Tests: unit 64/64 (9 new), e2e 166/166 (9 new in `video-progress`: seek to end, heartbeat
  burst, >2× speed, double counting, pauses, per-student, validation, admin 409).

## 2026-12-15 — Phase 4 (task 4.4)
- Student "My Courses" catalogue (all / started) and course page on `GET /courses` and
  `GET /courses/:slug`: progress, prerequisites, lock states, next lesson. Replaces the
  "coming soon" placeholder.
- Tests: frontend 138/138 (7 new). Browser check on the test database with a generated test
  student, 1440 px and 375 px.

## 2026-12-15 — Phase 4 (task 4.5)
- Lesson page `/lessons/:id` on the real API: MP4 (native player) and YouTube (IFrame API via
  youtube-nocookie, loaded only on YouTube lessons) with heartbeats, resume position, server
  coverage, quiz rules card, previous/next, module outline, locked / not-found states.
- Course page: open lessons are links; "Start course" / "Continue" button.
- Removed the Phase 1 simulated lesson prototype (mock lesson, simulated player, watch
  tracker, its spec) and the "Video Lessons" nav item; `/lessons` redirects to `/courses`.
  The quiz prototype components stay in `features/quizzes` for Phase 5.
- Tests: frontend 139/139 — 7 new; the 6 tests of the removed prototype (simulated watch
  tracker, prototype page) went with it; the 6 quiz-prototype tests moved to
  `features/quizzes/quiz-prototype.spec.ts`. Browser check on the test database: real YouTube playback sent heartbeats and
  the server credited the watched segment.

## 2026-12-15 — Phase 4 (task 4.6)
- `GET /me/dashboard` (student): lesson to continue (most recently touched open course, else
  the first open one) and real stats — lessons completed, videos watched, credited watch time,
  courses started/completed; published content only.
- Dashboard page on that API: greeting, continue/start card or "all caught up", four stat
  tiles, "Coming soon" card for XP, missions, leaderboard and achievements (P4-7). Loading and
  error/retry states. The dashboard mock file was removed.
- Student layout: removed the sample level card, "Level 7 · XP" line, avatar level badge and
  the notification bell with its sample count.
- Tests: backend e2e 168/168 (2 new dashboard scenarios, 401/403 checks), unit 64/64;
  frontend 141/141.

## 2026-12-15 — Phase 4 (task 4.7)
- `PUT /me/avatar` (students): sets the avatar theme, the only profile field a student may
  change (P4-6); unknown themes or extra fields are rejected.
- My Profile page `/profile` (was "coming soon"): who card with "ask your teacher" note,
  avatar picker saving at once with rollback on error, learning stats and started courses.
- The avatar theme list moved to `shared/ui/avatar/avatar-themes.ts` (shared by the picker and
  CurrentIdentity, keeps the initial bundle under its budget).
- Tests: backend e2e 169/169 (1 new), unit 64/64; frontend 144/144 (3 new).

## 2026-12-15 — Phase 4 (task 4.8)
- `GET /admin/students/:id/progress` (SUPER_ADMIN): stats, last activity and per-course,
  per-lesson progress (state, credited watch time, watched/completed dates) for published
  content, with the student's lock rules; 404 for non-students.
- Admin student page: read-only "Learning progress" card with collapsible courses and lesson
  tables.
- Tests: backend e2e 171/171 (2 new + the route added to the 401/403 and admin-id checks),
  unit 64/64; frontend 145/145 (1 new).

## 2026-12-15 — Phase 4 (task 4.9) — Phase 4 complete
- `test/student-access.e2e-spec.ts`: route sweep from controller metadata — every student
  route is STUDENT-only (only `GET /me` is open to any signed-in user), answers 401 anonymously
  and 403 to the admin without writing; a deactivated student is shut out at once; draft /
  archived content is 404 on every lesson route; locked lessons are 403 with no progress row;
  progress is private per student and no student route takes a student id; no student
  response contains answers, provider refs, hashes, tokens, email or phone.
- Docs: threat table (ARCHITECTURE §5) extended for Phase 4; README and plan status.
- Tests: backend e2e 178/178 (18 suites, 7 new), unit 64/64; frontend 145/145.

## 2026-12-15 — Phase 5 approved (P5-1…P5-9); task 5.1
- Migration `20261215200000_quiz_attempts` (additive): `QuizAttempt`, `QuizAnswer`, enum
  `QuizAttemptStatus`; one OPEN attempt per student/quiz; DB checks that no attempt exceeds the
  set size and that `passed` always matches the score. Applied to the dev DB with PO approval.
- `test/quiz-constraints.e2e-spec.ts` (5 tests); test DB reset includes the new tables.
- Tests: backend e2e 183/183 (19 suites), unit 64/64.

## 2026-12-15 — Phase 5 (task 5.2)
- `src/learning/quiz-engine.ts`: grading (all-or-nothing, weighted points, exact pass
  formula), submission validation, attempt gate, submit effect, attempt order/shuffle — pure
  functions, no DB.
- `quiz-engine.spec.ts` (16 tests). Unit 80/80.

## 2026-12-15 — Phase 5 (task 5.3)
- Student quiz API: `GET /lessons/:id/quiz`, `POST /lessons/:id/quiz/attempts` (start or
  resume), `GET /attempts/:id`, `POST /attempts/:id/submit` — `QuizService`, `SubmitAttemptDto`.
  Server-side grading; pass completes the lesson; 3rd failure locks (`QUIZ_LOCKED`, next set);
  failed results hide the key and explanations (P5-4).
- `test/quiz.e2e-spec.ts` (13 tests): video-first, resume, parallel start → one attempt,
  double submit → graded once, forged/incomplete answers refused, other students → 404,
  settings fixed at start, shuffled order kept, admin → 403.
- Tests: backend e2e 196/196 (20 suites), unit 80/80.

## 2026-12-15 — Phase 5 (task 5.4)
- Rewatch unlock: a completed watch cycle after `QUIZ_LOCKED` sets `VIDEO_WATCHED`, opening
  the next attempt set (`video-progress.service.ts`, one condition).
- `test/quiz-rewatch.e2e-spec.ts` (3 tests, real heartbeats with a test clock): watch → 3
  failures → lock → seeking does not unlock → rewatch → new set from attempt 1 → pass → next
  lesson; set 3 needs cycle 3; dashboard counts the lesson only after the pass.
- Tests: backend e2e 199/199 (21 suites), unit 80/80.

## 2026-12-15 — Phase 5 (task 5.5)
- Admin quizzes: once a student has an attempt, adding/replacing/deleting/reordering questions
  and deleting the quiz return `409 QUIZ_IN_USE` (P5-7); settings stay editable for new
  attempts. `AdminQuiz.attemptCount`; the editor shows a notice and hides question tools.
- `GET /admin/students/:id/progress`: per-lesson `quiz { attempts, attemptSet, bestScore,
  lastScore, passed, lastAttemptAt }`; last activity includes quiz attempts. Admin panel shows a
  Quiz column.
- `GET /admin/dashboard`: `learning { lessonsCompleted, quizAttempts, quizAttemptsPassed,
  averageQuizScore, quizzesLocked }`, shown in the "Learning statistics" card.
- Fix: the student progress panel no longer stretches the student page on narrow screens
  (grid item `min-width: 0`; the table scrolls inside its box).
- Browser check (test DB): 3 real failed attempts via the student API → dashboard, frozen quiz
  editor and progress row verified at 614 px and 1440 px.
- Tests: backend e2e 201/201 (21 suites), unit 80/80; frontend 146/146, build OK.

## 2026-12-16 — Phase 5 (task 5.6)
- Lesson page: the real quiz panel replaces the "coming soon" quiz card. `QuizApi`
  (`features/quizzes/quiz-api.ts`) and an API-backed `QuizSession`; panel, question and result
  components moved onto the server shapes. After a pass or a lock the page reloads the lesson,
  video progress and outline; Rewatch scrolls to the player.
- Removed the Phase 1 quiz mock (`quizzes/mock/mock-quiz-server.ts`, `models/quiz.models.ts`,
  `quiz-prototype.spec.ts`).
- `features/quizzes/quiz.spec.ts` (5 tests): answers sent once, failed result without the key,
  pass reveals answers and reloads the lesson, last failure asks for a rewatch (progress 0 %),
  locked / open / passed states, server error shown. Lesson spec updated.
- Tests: frontend 145/145, build OK. Browser check (test DB, 800 px and 375 px): fail → "2
  attempts left", no answer key; retry → pass → lesson Completed, next lesson opened; no
  console errors, no horizontal overflow.
- Dev setup note: the dev database had no accounts because `db:seed` had never succeeded
  (`SEED_ADMIN_PASSWORD` shorter than 12 characters); fixed by the PO in `.env`, seed run.

## 2026-12-16 — Phase 5 (task 5.7)
- `GET /me/dashboard` (and the admin progress report) `stats` gain `quizAttempts`,
  `quizzesPassed`, `averageQuizScore`.
- Student dashboard and My Profile: a fifth "Quizzes passed" tile ("avg n% · n attempts" or
  "No quiz attempts yet"); stat grids use auto-fit columns so five tiles share one row on
  wide screens. Admin student progress shows "Quizzes passed · avg n%".
- Course page already showed Completed lessons and the course Completed badge (4.4); verified
  with a fully completed course.
- Tests: backend e2e 201/201, unit 80/80; frontend 145/145, build OK. Browser check (test DB):
  course completed through the real quiz API (fail, pass, pass) → dashboard/profile "2 · avg
  66.7% · 3 attempts", course "Completed", 2/2; 375 px and 1440 px without overflow.

## 2026-12-16 — Phase 5 (task 5.8) — Phase 5 complete
- `student-access`: new sweep — quiz state, open attempt, resumed attempt, failed submit and
  re-read never contain `isCorrect`, `correct`, explanations or other secrets.
- ARCHITECTURE §5: Phase 5 threat rows and a spec §17 scenario → test map (6 and 8 belong to
  Phases 6–7). README and plan status.
- Tests: backend e2e 202/202 (21 suites), unit 80/80; frontend 145/145, build OK.

## 2026-12-16 — Phase 6 approved (P6-1…P6-8); task 6.1
- Migration `20261216100000_gamification` (additive): append-only `XpTransaction` ledger
  (unique per student/source/source id, trigger-protected), `StudentProfile.totalXp`, `Level`
  (seeded 1–10), `StudentAchievement`, `StudentMission`. Applied to the dev DB with PO approval.
- `test/gamification-constraints.e2e-spec.ts` (6 tests); test DB reset includes the new tables.
- Tests: backend e2e 208/208 (22 suites), unit 80/80.

## 2026-12-16 — Phase 6 (task 6.2)
- `src/gamification/xp-rules.ts`: XP amounts, levels, Tashkent day and streaks, 8 achievement
  definitions with rules, 3 daily missions — pure functions, no DB.
- `xp-rules.spec.ts` (12 tests). Unit 92/92.
- Two definitions differ from the literal P6-4/P6-5 wording to avoid paying twice for one act
  (passing a quiz is what completes a lesson): `FIRST_LESSON` = first video watched,
  `FIRST_QUIZ` = first quiz passed; mission `TAKE_QUIZ` = submit any attempt (instead of "pass
  a quiz"). Confirmed by the PO 2026-12-16.

## 2026-12-16 — Phase 6 (task 6.3)
- `GamificationModule` / `GamificationService`: per-student profile lock, idempotent ledger
  awards, `totalXp` in the same transaction, lesson / first-try / module / course items,
  level summary.
- Quiz submit: a passing attempt pays XP in its transaction; `AttemptResultView.rewards`.
- `test/xp.e2e-spec.ts` (7 tests): amounts, no bonus after a failure, module and course once
  with level-up, totalXp = ledger sum, parallel awards and parallel double submit pay once,
  draft lessons ignored, 0-XP lessons.
- Tests: backend e2e 215/215 (23 suites), unit 92/92.

## 2026-12-16 — Phase 6 (task 6.4)
- `GamificationService.afterEvent`: daily missions (Tashkent day), achievement rules over the
  student's records, one idempotent payout; `progress()`; `facts()`.
- Quiz submit always returns `rewards` (TAKE_QUIZ mission at least); the heartbeat that
  finishes a watch cycle returns `rewards` (WATCH_VIDEO + achievements).
- `GET /me/progress` (STUDENT): level, 8 achievements, today's missions, recent XP.
- `test/gamification.e2e-spec.ts` (8 tests, real heartbeats, test clock): new student, first
  video, perfect first-try pass (215 XP), once per day / next day, Tashkent midnight, 3-day
  streak and comeback, course champion with totalXp = ledger sum, admin 403 and no account
  data. `xp.e2e` now checks the learning sources only.
- Tests: backend e2e 223/223 (24 suites), unit 92/92.

## 2026-12-16 — Phase 6 (task 6.5)
- `GamificationService.backfillStudent` and `src/scripts/backfill-xp.ts` (`npm run xp:backfill`,
  dry run by default, `-- --apply` to write, counts only): XP and achievements for learning
  done before Phase 6; no past missions; idempotent.
- `test/xp-backfill.e2e-spec.ts` (4 tests): dry run writes nothing; apply pays 885 XP for the
  fixture (lessons, first try, module, course, 7 achievements); a second run pays nothing; XP
  already paid live is not paid again.
- Dev DB dry run: 0 students with earlier learning — nothing to backfill now; not applied.
- Fix while testing: the script loads `reflect-metadata` first (as `main.ts` does), otherwise
  env validation cannot convert `PORT` to a number.
- Tests: backend e2e 227/227 (25 suites), unit 92/92.

## 2026-12-16 — Phase 6 (task 6.6)
- `features/rewards/`: `ProgressApi` + models (`rewards-api.ts`, server icon names → Lucide),
  `ck-level-card`, `ck-achievement-medal` (tiers, locked state), Rewards page on `/rewards`
  (was "coming soon").
- Quiz result: "+XP", "Level up!", XP lines grouped by source, new badges.
- Dashboard side column: level, daily missions, recent achievements (prototype widgets moved
  onto the real API); "Coming soon" keeps only the leaderboard. Prototype mission/achievement
  models and `dashboard-icons.ts` removed.
- Profile: level and earned badges; "Avatar accessories are coming soon."
- `timeAgo` moved to `shared/format/time-ago.ts` (admin re-exports it) so student pages do not
  import admin code.
- Tests: frontend 147/147 (new `rewards.spec.ts`; dashboard and quiz specs updated), build OK
  with no budget warning. Browser check (test DB): first-try pass → +240 XP, Level up to 2,
  4 badges; dashboard, Rewards and profile show the same data; 800 px and 1440 px, no
  horizontal overflow.

## 2026-12-16 — Phase 6 (task 6.7)
- `GET /admin/students/:id/progress` adds `xp` (the student's progress view);
  `GET /admin/dashboard` `learning` adds `xpAwarded`, `achievementsEarned`. AdminModule imports
  GamificationModule.
- Admin UI: level, XP, missions today and earned badges on the student page; "XP earned" and
  "Badges earned" on the dashboard.
- Test isolation fix: the four `*-constraints` suites now reset the test DB in `beforeAll`.
  They relied on an empty database and failed (fixed slugs colliding with fixtures other suites
  leave behind) whenever another suite or a browser check ran first — the cause of the earlier
  one-off `content-constraints` failure.
- Tests: backend e2e 228/228 (25 suites, run twice), unit 92/92; frontend 147/147, build OK.
  Browser check (test DB): course completed through the API (790 XP) → admin dashboard "XP
  earned 790, Badges earned 5"; student page "Level 5 · 790 XP", 5 badges; no overflow.

## 2026-12-16 — Phase 6 (task 6.8) — Phase 6 complete
- `student-access`: no student route can write XP, badges or missions (the only student writes
  are learning actions; extra `totalXp` field refused, nothing paid); `/me/progress` in the
  secrets sweep.
- ARCHITECTURE §5: Phase 6 threat rows; spec §17.6 now mapped to tests (only §17.8 — the
  leaderboard — remains for Phase 7). README and plan status.
- Tests: backend e2e 229/229 (25 suites), unit 92/92; frontend 147/147, build OK.

## 2026-12-16 — Phase 7 approved (P7-1…P7-6); task 7.1
- Migration `20261216200000_ranking_config` (additive): single-row `RankingConfig` with the
  P7-1 defaults; checks for one row, weights summing to 100 %, target ranges and attempt
  factors that never reward more attempts. Applied to the dev DB with PO approval.
- `test/ranking-constraints.e2e-spec.ts` (5 tests).
- Tests: backend e2e 234/234 (26 suites), unit 92/92.

## 2026-12-16 — Phase 7 (task 7.2)
- `src/leaderboard/ranking-rules.ts`: attempt factors, normalised parts, Learning Score,
  deterministic ranking with the P7-3 tie-breakers, Tashkent period windows — pure functions.
- `ranking-rules.spec.ts` (12 tests), including the approved examples (Aziza 684, Bek 581).
  Scores are rounded down, which matches the presented example values.
- Unit 104/104.

## 2026-12-16 — Phase 7 (task 7.3)
- `LeaderboardModule`: `GET /leaderboard` (STUDENT) — week / month / all time / course
  boards, public rows only, the caller's row, score breakdown and gap to the next place,
  60 s cache per board. `LeaderboardQuery` validation.
- `test/leaderboard.e2e-spec.ts` (8 tests): the approved examples ranked from real records
  (Aziza 684 above Bek 581, gap 103), public fields only, eligibility (inactive, no lesson in
  the period, admin 403), Tashkent month/week boundaries, course boards (404 for draft/unknown),
  query validation, cache expiry, settings applied on recompute.
- Note: on a course board progress is the share of the course, so a student who finished the
  whole course with weak attempts (Bek 616) can rank above a careful student who finished 3 of 8
  lessons (Aziza 561) — as the approved formula defines.
- Tests: backend e2e 242/242 (27 suites), unit 104/104.

## 2026-12-16 — Phase 7 (task 7.4)
- `GET/PUT /admin/ranking-settings` (SUPER_ADMIN): `RankingSettingsDto`, `settingsProblems`
  (weights sum, course weights sum, factor order), audit `RANKING_SETTINGS_UPDATED` with the
  changed fields only, leaderboard cache cleared on save.
- `test/admin-ranking.e2e-spec.ts` (4 tests) and a unit test for `settingsProblems`; the route
  joined the admin access sweep automatically.
- Tests: backend e2e 246/246 (28 suites), unit 105/105.

## 2026-12-16 — Phase 7 (task 7.5)
- `/leaderboard` on `GET /leaderboard`: `LeaderboardApi`, API models, period and course
  filters (published courses), podium and rows with scores, own position with the gap to the
  next place, "How is my score calculated?" breakdown, loading/error/empty states, plain
  explanation of the ranking.
- Removed the Phase 1 leaderboard mock (`leaderboard.mock.ts`) and the last cross-feature mock
  (`src/app/mock/current-student.mock.ts`).
- Tests: frontend 143/143 (new `leaderboard.spec.ts` with 4 API tests replaces 8 mock tests;
  dashboard fixtures updated), build OK. Browser check (test DB): course completed through the
  API → week board "656 pts", breakdown 93/40/33/100 % matching a hand calculation; course
  board 773 pts without the badges part; 375 px without overflow.

## 2026-12-16 — Phase 7 (task 7.6)
- Student dashboard: "This week's top" preview on `GET /leaderboard?limit=3` (own row when
  lower, empty and not-ranked texts); "Coming soon" now lists only coding games.
- Admin: `/admin/ranking` "Ranking settings" screen (`RankingApi`, live totals and checks,
  save/undo, server problems), nav item "Ranking".
- Tests: frontend 147/147 (new admin `ranking.spec.ts`, 4 tests; dashboard spec covers the
  preview), build OK. Browser check of these two screens is deferred to 7.7 so the shared
  backend on port 3000 is not switched to the test DB while the PO is working.

## 2026-12-16 — Phase 7 (task 7.7)
- `leaderboard.e2e`: anti-cheating block (5 tests) — XP totals do not change the score,
  failed attempts never count, unpublished lessons stop counting, lessons beyond the target add
  nothing, the API is read-only and refuses unknown query fields. `student-access` secrets
  sweep now includes `/leaderboard`.
- ARCHITECTURE §5: Phase 7 threat rows; spec §17.8 mapped — all ten mandatory scenarios are now
  covered by tests.
- Tests: backend e2e 251/251 (28 suites), unit 105/105; frontend 147/147.
- Browser check (test DB, PO told beforehand; dev backend restored afterwards): dashboard
  "This week's top" (656 pts, own row), Ranking settings — 110 % flagged and save blocked,
  valid change saved with the confirmation, audit log shows "Ranking settings updated";
  test DB settings restored to the defaults.

## 2026-12-16 — Phase 7 (task 7.8) — Phase 7 complete
- PROJECT_SPEC §6 records the approved ranking formula; README and plan status.

## 2026-12-16 — Phase 8 approved (P8-1…P8-7); task 8.1
- Migration `20261216300000_coding_games` (additive): `XpSource.GAME`, `GameLevelProgress`
  (one row per student and level; code format, 1–50 blocks, 1–3 stars). Applied to the dev DB
  with PO approval.
- `test/games-constraints.e2e-spec.ts` (2 tests); test DB reset includes the new table.
- Tests: backend e2e 253/253 (29 suites), unit 105/105.

## 2026-12-16 — Phase 8 (task 8.2)
- `src/games/maze-engine.ts` (program checker, deterministic step interpreter, stars) and
  `maze-levels.ts` (12 Robo Maze levels: sequence, loops, conditions) — pure, no imports.
- Identical copies in `frontend/src/app/features/games/engine/`, guarded by
  `engine-copies.spec.ts`.
- `maze-engine.spec.ts` (23 tests): every level solved by its optimal program with exactly the
  optimal block count; crash / stopped / step limit; untrusted JSON refused (unknown blocks and
  fields, blocks not in the level, repeat counts, empty loops, nesting, size); stars.
- Unit 130/130.

## 2026-12-16 — Phase 8 (task 8.3)
- `GamesModule`: `GET /games/maze/levels`, `GET /games/maze/levels/:code`,
  `POST /games/maze/levels/:code/runs` (STUDENT) — server-side check and replay, best result
  kept, 15 XP on the first completion, levels unlocked in order.
- Gamification: `XP.GAME = 15`, badges `FIRST_PROGRAM` and `MAZE_MASTER` (10 in total),
  facts include solved levels.
- `test/games.e2e-spec.ts` (9 tests): level list and locks, record and pay once, failed runs
  write nothing, invalid programs refused (incl. extra body fields such as `solved`), endless
  loop stopped at 200 steps, best result kept, all 12 levels → "Maze master" with parallel runs
  paying once and totalXp = ledger sum, per-student progress, students only. Updated
  `student-access` (the run route is a learning write) and the badge counts in two suites.
- Tests: backend e2e 262/262 (30 suites), unit 130/130; frontend 147/147.

## 2026-12-16 — Phase 8 (task 8.4)
- New frontend dependency `blockly` ^13.5.1 (P8-1; Apache-2.0; `npm install` reported 0
  vulnerabilities).
- `features/games/blockly/`: Robo blocks, token-based theme, level toolbox, blocks → engine JSON
  converter, `RoboWorkspace` component (not routed yet — the level page comes in 8.5).
- `robo-blocks.spec.ts` (5 tests, headless Blockly workspace): start state, sequences, loops,
  if/else (the converted program solves level 10 with the engine), loose blocks ignored, level
  toolbox.
- Tests: frontend 152/152, build OK (Blockly is not in any bundle until the games route uses it).

## 2026-12-16 — Phase 8 (task 8.5)
- Robo Maze level page (`/games/maze/:code`): `GamesApi`, `MazeView` (grid, Robo, flag,
  animation, reduced motion), Run / Step / Reset with speeds, local engine run for the
  animation, server replay of solved programs, result card with stars, XP and badges, hints
  (`maze/hints.ts`), locked state.
- Tests: frontend 157/157 (new `games.spec.ts`: hints, step-through and submit, no server call
  for a failed run, engine problems shown, locked level; the Blockly editor is stubbed there),
  build OK — Blockly only in the lazy `maze-level-page` chunk (756 kB / 163 kB gzip), initial
  bundle unchanged.
- Browser check (test DB; dev backend restored afterwards): three "move forward" blocks dragged
  under the start block → Run → Robo at the flag → server confirmed: 3 stars, +40 XP, "First
  program"; level 2 unlocked with the turn block; 375 px without horizontal overflow.
- Fixed during the check: the speed list showed "slow" instead of the selected "normal"; the
  level kicker now reads "Steps in order / Loops / Conditions".

## 2026-12-17 — Phase 8 (task 8.6)
- `/games` level map (`features/games/map/games-page`): levels grouped by concept with stars,
  locked/next/solved states, progress bar and a "Play level n" button; replaces the "Coming soon" page.
- Dashboard: the "Coming soon" card became a live "Robo Maze" card (progress + next level link).
- Rewards: icons "puzzle" and "crown" for the two game badges; `GAME` XP source shown as "Robo Maze: level n".
- Tests: frontend 159/159 (map grouping/states/error-retry, dashboard card); build OK, initial bundle 316.7 kB.
- Browser check (test DB): 2 levels solved through the API → map shows 3 stars on levels 1–2, level 3 next,
  level 4 locked; dashboard card "2 of 12 levels solved · Play level 3"; Rewards shows "First program" and
  "Robo Maze: level 1/2" in Recent XP.

## 2026-12-17 — Phase 8 (task 8.7)
- Full runs: backend typecheck clean, unit 130/130, e2e 262/262 (30 suites; `MAZE_MASTER` after all
  12 levels is covered in `games.e2e-spec.ts`); frontend 159/159; build OK, initial bundle 316.7 kB,
  Blockly only in the lazy `maze-level-page` chunk (756 kB / 162 kB gzip).
- Not done: a browser run through all 12 levels — port 3000 was held by another project's process
  (Remotion Studio), so the test backend could not be started; to be repeated once the port is free.

## 2026-12-17 — Phase 8 (task 8.8)
- Docs aligned with the shipped design: ARCHITECTURE principle now says the server replays every
  program; API "planned groups" removed; README status; DEVELOPMENT_PLAN marks Phase 8 as built.

## 2026-12-17 — Phase 9 (tasks 9.1–9.2)
- `GET /admin/analytics` (SUPER_ADMIN, read-only, 60 s cache, no migration): 30-day Tashkent
  activity series, per-course and per-lesson statistics, hardest questions, Robo Maze solves and
  stars per level, inactive students (by public display name). `LearningModule` now exports `Clock`.
- Tests: `analytics-rules.spec.ts` (6) and `admin-analytics.e2e-spec.ts` (4: 401/403, empty
  platform, exact numbers over seeded history incl. privacy check, cache). Backend typecheck and
  build clean; unit 136/136; e2e 266/266 (31 suites; the admin access sweep covers the new route).

## 2026-12-17 — Phase 9 (task 9.3)
- Admin "Analytics" page (`/admin/analytics`, sidebar item): own SVG bar chart of daily active students,
  per-course lesson table, hardest questions, Robo Maze solves per level, inactive students; loading,
  error/retry and empty states. No new dependency.
- Tests: frontend 162/162 (new `analytics.spec.ts`: full page, empty data, error + retry); build OK,
  initial bundle 316.9 kB, lazy `analytics-page` chunk 12.4 kB (4.0 kB transfer).
- Not done: browser check — port 3000 is still held by another project's process, so the backend
  could not be started.

## 2026-12-17 — Phase 9 (task 9.4)
- Polish audit (code level): no hex colours outside the token files; the 14 remaining literal `rgb(…)`
  overlays/shadows in 7 components now use `color-mix()` of `--ck-white` / `--ck-slate-900`.
  Reduced motion is handled globally (`_base.scss`, `_tokens.scss` zero all durations); focus rings
  replace every `outline: none`; both layouts have a skip link and a focusable `<main>`; the student
  drawer closes with Escape; every page has loading and error states; no icon-only button lacks a label.
- Analytics "students to check in on": a screen-reader-only comma joins the name and "last seen …".
- Tests: frontend 162/162, build OK (initial 316.9 kB). Not done: visual/mobile/keyboard check in the
  browser (port 3000 held by another project's process).
- Found, left alone: `GamesPromo` and `WeeklyActivity` prototype components are no longer used by any page.

## 2026-12-17 — Phase 9 (task 9.5)
- Final runs: backend typecheck clean, unit 136/136, e2e 266/266 (31 suites); frontend 162/162; build OK,
  initial bundle 316.9 kB. ARCHITECTURE gained section 11b (admin analytics); README status updated.
- Open: browser check of the Robo Maze run (8.7), Analytics page (9.3) and polish (9.4).

## 2026-12-17 — Phase 10 (task 10.1)
- Security review recorded in ARCHITECTURE §11c: auth, cookies, authorization, injection, errors, secrets
  and CORS reviewed with no exploitable issue; `npm audit` findings are all development tooling
  (accepted, reasons written down); four hardening findings F1–F4 assigned to tasks 10.2–10.7.
- No code changed in 10.1.

## 2026-12-17 — Phase 10 (task 10.2)
- Per-student rate limits on video heartbeat (30/min), quiz start (10), quiz submit (10), game run (30) and
  avatar change (20): `@StudentLimit(name)` + global `StudentLimitGuard`, 429 `RATE_LIMITED` with `Retry-After`.
- Tests: `student-rate-limit.e2e-spec.ts` (4: limit and retry header, isolation between students on one IP,
  separate buckets, unauthenticated requests still 401) and `student-limit.spec.ts`; `quiz-rewatch` resets the
  limiter before each simulated viewing (its test clock plays a minute of video in milliseconds).
  Backend typecheck and build clean; unit 137/137; e2e 270/270 (32 suites).

## 2026-12-17 — Phase 10 (task 10.3)
- `deploy/security-headers.conf`: CSP (Report-Only line active, enforcing line ready), nosniff, Referrer-Policy,
  Permissions-Policy, HSTS (commented until HTTPS).
- Production build no longer inlines critical CSS, so `index.html` has no inline script (`angular.json`).
- `frontend/scripts/check-csp.mjs` + `npm run check:csp` guard the build against policy drift.
- Browser check with the policy enforced: login, dashboard, YouTube lesson, Robo Maze (Blockly) clean; injected
  script and `eval` blocked. Admin pages not yet checked.

## 2026-12-17 — Phase 10 (task 10.4)
- `validateEnv` has production-only rules (https bare origin, no localhost, no placeholder secrets,
  `TRUST_PROXY ≥ 1`), 9 new unit tests; secrets are never echoed.
- `main.ts`: production log levels, failed start logs a fatal line and exits 1.
- `.env.example` documents `NODE_ENV`, `PORT`, `FRONTEND_ORIGIN`.
- Real start with a bad production environment refused with a readable message. Graceful shutdown on SIGTERM
  could not be exercised on Windows; to be verified on the Linux host (runbook).

## 2026-12-17 — Phase 10 (task 10.5)
- `.github/workflows/ci.yml`: backend job (build/typecheck, unit, e2e against a PostgreSQL 17 service container),
  frontend job (tests, production build, `check:csp`), audit job (gate: critical advisories in production
  dependencies; full report is informational). Read-only token, no secrets, throw-away JWT key per run,
  concurrency cancels superseded runs.
- The workflow itself had not run on GitHub yet when this was written; it has since (see Phase 13.1).

## 2026-12-17 — Phase 10 (task 10.6)
- `deploy/backup.sh`, `deploy/restore.sh`, `deploy/pg-env.sh`; procedure and verification in DATABASE.md.
- Restore tested against a real dump of the development database (read-only on the source): 23 tables, identical
  row counts; refusal paths tested.

## 2026-12-17 — Phase 10 (task 10.7)
- `docs/DEPLOYMENT.md` (setup, first release, verification, update/rollback, backups, operations, gaps) and
  `deploy/nginx-codekids.conf`, `Caddyfile`, `codekids-api.service`; `.gitattributes` keeps shell/config files LF.
- Not executed anywhere: no server, domain or account exists.

## 2026-12-17 — Phase 10 (task 10.8)
- Final run: backend typecheck/build clean, unit 147/147, e2e 270/270 (32 suites), frontend 162/162,
  `ng build` (initial 316.9 kB), `check:csp` passed, `npm audit --omit=dev --audit-level=critical` exit 0.
- Browser (static server + API proxy on one origin, test database, CSP enforced): all admin pages incl. the lesson
  editor's YouTube preview and Analytics loaded with no violations; the 8.7 gap closed at API level: all 12 Robo Maze
  levels solved with the optimal programs against the live server (3 stars each, levels unlocked in order, badges
  "First program" and "Maze master" appeared on the student dashboard). Blockly UI was exercised on level 1–2 earlier
  and on level 1 under CSP; levels 3–12 were not played by dragging blocks.

## 2026-12-17 — Phase 11 (task 11.1)
- Transloco 8.4.1 added (approved P11-1); language service, switcher (login page, student topbar), dictionaries
  `en`/`uz`/`ru` (switcher texts only so far), `check:i18n`, test setup with real dictionaries, CI step.
- Frontend initial bundle 316.9 → 339.7 kB (budget 500 kB).
- Browser: browser language (ru) detected, switching to Oʻzbekcha changed the label and `<html lang="uz-Latn">`,
  the choice survived a reload, no CSP violations.

## 2026-12-17 — Phase 11 (task 11.2)
- `PUT /me/locale` (student only, `en|uz|ru`, strict body, shared `profile` rate-limit budget); route sweeps updated.
- No migration: `StudentProfile.locale` existed; `/me` and the admin create/update already carried `locale`.
- Tests: new e2e (valid values, 6 invalid bodies, other profiles untouched, 401, 403); backend unit 147/147, e2e 271/271.

## 2026-12-17 — Phase 11 task 11.3 (shell and sign-in in three languages)
- Login page, student layout, sidebar, bottom tab bar, browser tab titles (`PageTitleStrategy`, route `data.titleKey`),
  dashboard and its widgets, level card, medals and leaderboard row read their text from the dictionaries (en/uz/ru).
- `Translator` service for code: `t`, `tryT`, `plural` (`Intl.PluralRules`; Russian one/few/many/other), `ago`
  (`Intl.RelativeTimeFormat` in the active language), `error` (by API error `code`, never the server's English message).
- Achievement and mission texts are chosen by `code` (`achievements.<CODE>.*`, `missions.<CODE>.*`).
- Account language: after `/me` loads the student's `profile.locale` wins over the device; a switch made while
  signed in is saved with `PUT /me/locale`.
- uz/ru texts are Claude drafts and need native review. Admin panel and the remaining student pages (courses, lessons,
  quizzes, games, rewards page, leaderboard page, profile) follow in 11.4–11.6.

## 2026-12-17 — Phase 11 task 11.4 (learning flow in three languages)
- Course catalog, course page, lesson page, quiz (panel, question, result), profile page read text from the dictionaries.
- Course levels, lesson states, question types, XP sources and avatar names are chosen by code/key; counts use plural forms
  (`courses.lessonCount`, `quiz.questionCount`, …), durations use `common.hours` / `common.minutes`.
- `QuizSession` takes a `Translator`; failures show text by API error `code` (`errors.codes.*`), not the server's English message.
- Lesson lock reasons: only the course/lesson title is taken from the server's sentence; the wording comes from the dictionary.
- Admin panel stays English (the shared lesson-state labels moved to a local map in the admin student-progress panel).
- Quiz question prompts, options and lesson/course titles are admin-authored content and are shown as written (P11-5).

## 2026-12-17 — Phase 11 task 11.5 (gamification in three languages)
- Rewards page, leaderboard page, filters, podium: translated; period names by key, counts by plural forms.
- Score-breakdown parts and hints come from the dictionary; XP history lines ("Badge: …", "Mission: …", "Robo Maze: level N") built from keys.
- Guard: `i18n.spec.ts` checks every achievement code and mission code (from `xp-rules.ts`) has texts in en/uz/ru.

## 2026-12-17 — Phase 11 task 11.6 (games in three languages)
- Robo Maze level map and level page translated; level titles and goals come from the dictionary by level `code`
  (`maze.levels.<code>.*`), the server's English text is only the fallback.
- Blockly: block texts are built from the dictionary when a block is created (`setBlockTranslator`), including the
  dropdown choices; Blockly's own UI texts load per language (`blockly/msg/{en,uz,ru}`, lazy).
- The engine's refusal reasons are now `{ key, params }` (`maze.problem.*`) instead of English sentences.
- Run hints, maze screen-reader description, speed names, star counts and block counts use plural forms.
- Guard: `robo-blocks.spec.ts` creates every block with the uz and ru texts (a translation that drops a `%n` placeholder fails).
- Note: the block editor keeps the language it was opened in; switching language mid-level applies after reopening the level.

## 2026-12-17 — Phase 11 task 11.7 (dictionary checks)
- New guard in `i18n.spec.ts`: every uz/ru text must use the same `{{values}}` and `%n` slots as the English text (checked by mutation).
- Avatar accessible labels translated. No student-facing page shows an absolute date or a formatted number, so the only `Intl`
  formatter needed is the relative time ("5 minutes ago"), already locale-aware since 11.3.
- Not translated on purpose: admin panel (P11-6) and unused components (`coming-soon`, `GamesPromo`, `WeeklyActivity`).

## 2026-12-17 — Phase 11 task 11.9 (final checks)
- Engine refusal reasons carry an English `text` next to `key`/`params`, so the API's `VALIDATION_ERROR` details stay English
  (docs/API.md) while the browser translates by key; the backend copy of `maze-engine.ts` was kept identical
  (the copy test caught the drift).
- Browser check (built app, CSP enforced, test DB): 375 px, uz / ru / en, dashboard, courses, games, leaderboard, rewards, profile —
  no horizontal overflow, page titles follow the language, account language applied after sign-in and saved on switch;
  Robo Maze editor in Russian (block texts, tooltips, labels), Cyrillic and Uzbek `oʻ` glyphs render; no new CSP violations.

## 2026-12-17 — Phase 12 (clean-up and quality)
- Removed unused code: `GamesPromo`, `WeeklyActivity` (and its spec), `coming-soon`, `TIER_LABEL`, `XP_SOURCE_LABEL`, dashboard view models.
- Language selector shows short codes (EN / UZ / RU) below 640 px so page titles are no longer cut off.
- New spec: every one of the 12 Robo Maze levels is built from Blockly blocks, converted and run to the flag; every solution's blocks are offered by its level toolbox.
- Browser check (built app, CSP enforced, test DB): levels 1 (moves), 5 (repeat 7) and 9 (repeat until flag) solved by dragging blocks; server accepted the run (+XP, badge).
  Level 10 (if/else) was not completed by hand: dropping blocks into its narrow branch slots with scripted drags was unreliable (tooling, not an app error).
  The engine's refusal message for an empty branch showed correctly in Uzbek.
- `docs/I18N_REVIEW.md`: all texts in one table for native-speaker review.

## 2026-12-18 — Phase 13 task 13.1 (deployment review, offline)
- Confirmed from GitHub's public API: CI ran 14 times; the two failures (8eb7a2d, b611232) were the backend/frontend engine copy drift, fixed in 78808f7; latest runs pass.
- Repository is **public**: checked tracked files and history for `.env`, keys and credentials: none (only `backend/.env.example`).
- Fixed `deploy/nginx-codekids.conf` (`http2 on;` unsupported by Nginx 1.24), `deploy/Caddyfile` (HSTS now off until the first real HTTPS check), `docs/DEPLOYMENT.md` (hex DB password, Caddy recommended, status).
- Shell scripts pass `bash -n`. Nginx, Caddy and systemd could not be run here (not installed on this PC).

## 2026-12-18 — Phase 14 (dark/light theme, demo accounts)
- Frontend: `core/theme/` (`ThemeService`, `ThemeToggle`); dark tokens under `:root[data-theme='dark']`; the device setting is the default, a choice is remembered per device. Blockly re-themes live.
- Contrast check in the built app (dark): no text under 4.5:1 on dashboard, courses, games, leaderboard, rewards, profile.
- Backend: `npm run db:seed:demo` creates `demo.admin` / `demo.student` (public sample passwords — repository is public, so the command refuses production and non-local databases). If the database already has its one SUPER_ADMIN, only the student is added.
- Tests: frontend 196 pass; backend unit 152 pass; demo-seed and identity-seed e2e 9 pass.

## 2026-12-19 — Phase 15 (code-studio look)
- DB: migration `20261219100000_course_track` (enum `CourseTrack`, nullable `Course.track`). Applied to the `_test` database only; the dev database still needs `npx prisma migrate deploy` (PO).
- Backend: `track` in admin course create/update/detail/list and student catalog/course; e2e test for set/validate/clear.
- Frontend: `MotionService`, `TrackBadge`, `TrackStrip`; hero terminal greeting; animations; JetBrains Mono (self-hosted); profile "Animations" switch; admin course form "Track".
- Tests: frontend 202 pass.

## 2026-12-19 — Phase 16 (activity heatmap)
- Backend: `GET /me/activity` (XP per day, 12 weeks, streaks) from the student's own XP rows; `currentStreak`, `buildActivity` in `xp-rules.ts`. Same Asia/Tashkent day as missions (approved UTC replaced for consistency; see DEVELOPMENT_PLAN).
- Frontend: `ActivityApi`, `ActivityHeatmap` on the dashboard.
- Shows "days with XP awards": XP is paid once per lesson/quiz/level, so repeating something already rewarded does not light a square.
- Tests: frontend 205 pass; backend e2e gamification 15 pass (full run below).
