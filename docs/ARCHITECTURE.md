# Architecture

Status: Phase 1 draft (approved direction: npm-workspaces monorepo, Angular + NestJS +
PostgreSQL + Prisma 7.x). Items marked **[decision]** still need Product Owner sign-off when
their phase starts.

## 1. System overview

```
 Browser (Angular SPA)
   │  HTTPS, JSON (REST /api/v1)
   │  access token: Authorization: Bearer (memory only)
   │  refresh token: httpOnly Secure SameSite=Strict cookie
   ▼
 NestJS API ──────────► PostgreSQL (Prisma 7.x, migrations)
   │
   └──────────────────► Video provider (configurable adapter; metadata only in DB)
```

- The SPA never decides anything business-critical; it renders state returned by the API.
- Video bytes never touch PostgreSQL.
- Coding games: the student builds a block program in the browser, which is converted to a JSON
  instruction list. The browser runs it only to animate; the server **replays** it in a pure,
  bounded interpreter (no `eval`, no student code is ever executed as code) and alone decides
  the result, stars and XP (see section 11).

## 2. Repository

```
frontend/                 Angular 22 app
backend/                  NestJS 12 app          (Phase 2)
packages/shared/          API contract types     (Phase 2)
docs/
```

`packages/shared` contains only TypeScript types/enums (no runtime logic) so both apps compile
against the same request/response shapes.

## 3. Frontend (Angular)

- Standalone components, Angular Router with lazy-loaded feature routes, SCSS, **signals** for
  local/component state, `HttpClient` with functional interceptors, Reactive Forms.
- `OnPush`-style rendering via signals; zoneless change detection (Angular 22 default for new
  apps) unless a library requires zone.js.

```
src/app/
  core/        auth (session service, token store), guards (auth, role), interceptors
               (auth header, refresh-on-401, error), services (api base), models
  shared/      ui/ (button, card, progress, badge, avatar, stat-tile…), directives, pipes
  features/    auth, student-dashboard, courses, lessons, quizzes, coding-games,
               leaderboard, rewards, profile, admin
  layout/      student-layout, admin-layout
src/styles/    tokens, typography, base, utilities
```

Auth on the client (`src/app/core/auth`, since 2.6):
- `AuthService` (signals `user`, `status`, `isAuthenticated`): access token **in memory only**;
  refresh token is the httpOnly cookie. `restoreSession()` runs in `provideAppInitializer`
  before the first route. A non-secret `localStorage` flag `ck_has_session` only says "this
  browser signed in before", so anonymous visits do not fire a refresh that must fail.
- Refresh is single-flight (parallel 401s → one `POST /auth/refresh`). Outcomes: `ok`,
  `rejected` (401/403 → session cleared, redirect to `/login?returnUrl=…`), `failed` (network —
  the user stays signed in). Logout clears the session even if the API call fails and tells
  other tabs via `BroadcastChannel('ck-auth')`.
- Interceptors (`provideHttpClient(withInterceptors([authInterceptor, apiErrorInterceptor]))`):
  `authInterceptor` adds `Authorization: Bearer` only to `/api/v1/*` (never to other hosts or
  the cookie endpoints) and refreshes + retries once on 401; `apiErrorInterceptor` turns every
  failure into `ApiError { status, code, message, details, requestId }` (`NETWORK_ERROR` when
  the server is unreachable).
- Guards (UX only — the API enforces everything): `authGuard`, `roleGuard(...roles)`,
  `guestGuard`; they await the start-up restore. `safeReturnUrl` accepts in-app paths only.
  `homeFor(role)`: student → `/dashboard`, admin → `/admin`.
- Routes (2.7): `/login` (`guestGuard`), `/admin` (`authGuard` + `roleGuard('SUPER_ADMIN')`;
  since 3.3 `AdminLayout` with dashboard, students (3.4: list, new, `:id`), courses (3.7: list, new, `:id`, `:courseId/lessons/:lessonId`), audit log (3.10, read-only, filters in the URL)), student shell `''` (`authGuard` + `roleGuard('STUDENT')`; since 4.4 `courses` and `courses/:slug`, since 4.5 `lessons/:id` on the real API; `lessons` redirects to `courses`).
  Router uses `withInMemoryScrolling({ scrollPositionRestoration: 'enabled' })`.
- `CurrentIdentity` loads `GET /me` once per signed-in user and exposes `{ displayName,
  firstName, avatarTheme }` (falls back to the login result). Layout, dashboard greeting and
  the leaderboard "you" row use it; level / XP / notifications stay labelled sample data until
  their APIs exist.

Rules: presentation components receive data via inputs; feature-level "page" components talk
to feature services; services talk to the API. Mock data for the Phase 1 prototype lives only
in `*.mock.ts` files — `features/<feature>/mock/` for feature data and `src/app/mock/` for
cross-feature data (e.g. the current student) — each headed with a ⚠️ MOCK comment, and is
removed when the real API lands.

### i18n
**Status (Phase 11, task 11.3 done — shell, sign-in and dashboard converted; `Translator` for code, account language synced):** `@jsverse/transloco` is installed and wired; `core/i18n` holds `LanguageService`
(signal `current`, `tag` for `Intl`, `localStorage` key `ck.language`, sets `<html lang>`: `en`, `uz-Latn`, `ru`),
`LanguageSwitcher` (native `<select>`, each language in its own name; on the login page and the student topbar) and
the dictionary loader (JSON files in `src/app/i18n/` bundled as lazy chunks, so the CSP needs no new source).
Start-up order: stored language → browser language → English; the dictionary is loaded before the first screen
renders. Missing keys fall back to English. Guards: `i18n.spec.ts` (en/uz/ru have identical keys, none empty),
`npm run check:i18n` (every key used in code exists in `en.json`; runs in CI). Specs get the real dictionaries
through `src/test-setup.ts`. Screens are moved to keys in tasks 11.3–11.6; until then they still show English literals.

Original design notes: all user-facing strings will go through translation keys with an `en` dictionary. The Phase 1
prototype uses English literals; they are moved to keys when the i18n library is chosen at the
start of Phase 2. Uzbek (`uz-Latn`) and Russian (`ru`) dictionaries added
later without code changes. **[decision, Phase 2]** library choice: Angular built-in `$localize`
(build-time, one bundle per locale) vs a runtime library (`@jsverse/transloco`). Recommendation:
Transloco — runtime language switching suits a children's platform where a parent may switch.

## 4. Backend (NestJS)

Module per domain: `auth, users, students, courses, modules, lessons, videos, quizzes,
attempts, progress, gamification, rewards, leaderboard, coding-games, analytics, audit`, plus
`common` (filters, interceptors, decorators, pipes), `config` (validated env), `database`
(Prisma service).
Built so far: `auth`, `audit`, `admin` (students, content, quizzes, dashboard, audit log —
every controller `@Roles('SUPER_ADMIN')`), `video` (provider adapters), `learning` (since 4.2:
student catalogue, course outline, lesson; every controller `@Roles('STUDENT')`; lock rules in
`learning/lock-rules.ts`).

- Controllers: routing, DTO validation, auth decorators only.
- Services: all business rules; transactions via `prisma.$transaction`.
- Global (`src/app.setup.ts`, shared by `main.ts` and the e2e tests): prefix `/api/v1`,
  `helmet`, no `X-Powered-By`, request-id middleware (`X-Request-Id`), `ValidationPipe({
  whitelist, forbidNonWhitelisted, transform })` → `VALIDATION_ERROR` with per-field details,
  catch-all exception filter producing the error format in `docs/API.md` (5xx details are
  logged, never returned). `@nestjs/throttler` is added with the auth endpoints (2.5).
- **No CORS.** Development: the Angular dev server proxies `/api` to `:3000`
  (`frontend/proxy.conf.json`). Production: API and frontend share one origin. The cookie-based
  refresh endpoint additionally checks `Origin` against `FRONTEND_ORIGIN`.
- Config validated at boot (`src/config/env.validation.ts`); the app refuses to start with a
  missing or invalid variable and never prints the values.
- Module format: NestJS 12 ships ES modules; the app compiles to CommonJS and loads them via
  Node's `require(esm)` (Node ≥ 22.12). Jest therefore runs with `--experimental-vm-modules`,
  exactly as in the official Nest 12 template.
- Database: `DatabaseModule` (global) provides `PrismaService` (Prisma 7 client generated into
  `src/generated/prisma`, git-ignored, rebuilt on `npm install`/build; `@prisma/adapter-pg`).
  The Prisma CLI reads `backend/.env` via Node's `process.loadEnvFile` (no dotenv).
- Tests: unit `src/**/*.spec.ts` (`npm run test:backend`), HTTP e2e `test/**/*.e2e-spec.ts`
  booting the real app in-process (`npm run test:e2e --workspace backend`); DB tests run against
  the local database inside always-rolled-back transactions. Since 2.4 the e2e run uses a
  separate database `<dev db>_test` (`test/support/global-setup.js` creates it and runs
  `prisma migrate deploy`; suites truncate it, refusing any database not named `*_test`).
  The database role therefore needs `CREATEDB`.

## 5. Authentication & authorization

- Login with **username + password** (students need no email — less child PII).
- Hashing: **Argon2id** (`argon2` package; m=64 MiB, t=3, p=1 — above the OWASP minimum).
  Parameters live in `PasswordHasher`; `needsRehash` lets login upgrade old hashes later.
- Password policy (`auth/password-policy.ts`): admin ≥ 12 chars, students ≥ 8, max 128, must not
  contain the username or be one repeated character. Kept simple enough to explain to children.
- Accounts: the single SUPER_ADMIN is created only by `npm run db:seed` from `SEED_ADMIN_*` env
  values. The seed is idempotent and never overwrites an existing password or a different
  admin. A labelled demo student (`SEED_DEMO_STUDENT=true`) is refused when
  `NODE_ENV=production`. Seed actions are written to `AuditLog`.
- Access token: JWT HS256 (`JWT_ACCESS_SECRET`, iss `codekids-api`, aud `codekids-web`), 15 min,
  held in memory on the client. Claims: `sub` (user id), `role`, `fid` (session family). The
  global `AccessTokenGuard` verifies the signature **and** that the family still exists for an
  active user (one indexed query), so logout / deactivation / theft take effect immediately;
  the role used for authorization is read from the database, not the token.
- Refresh token: random 256-bit value, stored **hashed** in `Session` table, sent as httpOnly
  cookie scoped to `/api/v1/auth`, rotated on every refresh; reuse of an old token revokes the
  whole session family. Implementation (`auth/session.service.ts`): `revokedAt` is set only by
  rotation; logout, deactivation and detected reuse **delete** the family's rows. A rotated
  token presented again within 10 s (two tabs refreshing at once) gets a sibling session; later
  it counts as reuse (`REFRESH_TOKEN_REUSE_DETECTED` audit entry). Rotation keeps the family's
  absolute expiry (`REFRESH_TOKEN_TTL_DAYS`, default 7) — after that the user signs in again.
- Deactivation or admin password reset deletes all sessions → user is logged out immediately.
- Roles: `SUPER_ADMIN`, `STUDENT`. `@Roles()` + `RolesGuard` on every admin route; default-deny
  global auth guard. `@Public()` only on `GET /health`, `POST /auth/login`, `/auth/refresh`,
  `/auth/logout` (the last two are protected by the refresh cookie + Origin check instead).
  `test/security-baseline.e2e-spec.ts` scans every registered route and fails if this list
  changes, so a new public route is always a deliberate, reviewed change.
- Single SUPER_ADMIN created by a seed script from env vars; there is **no** registration
  endpoint for any role. The DB enforces at most one SUPER_ADMIN (partial unique index).
- Login rate-limited per IP + username; generic error message ("invalid credentials").
  Implemented with `@nestjs/throttler` on the auth controller only (`auth/rate-limit.ts`):
  - IP + username (case-insensitive): 10 attempts / 15 min — password guessing on one account;
  - whole IP: 100 / 15 min — username spraying; generous because a classroom shares one IP;
  - refresh/logout: 60 / min per IP.
  Counted before validation, so malformed requests count too. `429 RATE_LIMITED` with a
  `Retry-After-<name>` header (seconds). Counters are in memory (one API instance); a shared
  store is required before running several instances. `TRUST_PROXY` (number of reverse proxies)
  must match the deployment so the real client IP is used.
- Authorization order (global guards): `AccessTokenGuard` → `RolesGuard`. `@Roles(...)` on a
  route/controller admits only those roles (role read from the DB). Any controller under
  `/admin` without `@Roles()` is denied to everyone — a forgotten decorator fails closed.
- Audit entries so far: `LOGIN_SUCCEEDED`, `LOGIN_FAILED` (reason: unknown_user / bad_password
  / disabled), `LOGOUT`, `REFRESH_TOKEN_REUSE_DETECTED`, `SEED_ADMIN_CREATED`,
  `SEED_DEMO_STUDENT_CREATED`, and since 3.2 `STUDENT_CREATED`, `STUDENT_UPDATED`,
  `STUDENT_ACTIVATED`, `STUDENT_DEACTIVATED`, `STUDENT_PASSWORD_RESET`; content (3.5): `CONTENT_CREATED`,
  `CONTENT_UPDATED`, `CONTENT_PUBLISHED`, `CONTENT_ARCHIVED`, `CONTENT_DELETED`, `CONTENT_REORDERED`,
  `COURSE_PREREQUISITES_CHANGED` (entityType Course/Module/Lesson); video (3.6): `VIDEO_ATTACHED`,
  `VIDEO_REPLACED`, `VIDEO_REMOVED` (entityType Lesson); quizzes (3.8): `QUIZ_CREATED`, `QUIZ_UPDATED`,
  `QUIZ_DELETED`, `QUESTION_CREATED`, `QUESTION_UPDATED`, `QUESTION_DELETED`, `QUESTIONS_REORDERED` (entityType Lesson). Never passwords, tokens or hashes. Rate-limited requests are not
  audited (they would flood the table).
- Audit log entries for admin actions (create/edit/deactivate student, reset password,
  publish content, change rules).

### Security tests (Phase 2 baseline, extended in Phase 3)

| Threat | Covered by |
|---|---|
| New route accidentally public | route inventory + anonymous 401 sweep (`security-baseline`) |
| Forged / altered access token (other key, `alg: none`, HS512, wrong iss/aud, forged role) | `security-baseline`, `auth` |
| Expired token, unknown user, missing / dead session family | `security-baseline`, `auth` |
| Stolen refresh token reused | reuse detection revokes the family (`auth`) |
| Cross-site refresh/logout (CSRF) | SameSite=Strict cookie + Origin check (`auth`) |
| Student reaching admin routes; forgotten `@Roles` | `access-control` |
| Role escalation via token claims | role read from DB (`access-control`) |
| Password guessing / spraying | per IP+username and per IP limits (`access-control`) |
| Account enumeration | identical error for unknown user and wrong password (`auth`) |
| Secrets in responses (hashes, refresh token) | `security-baseline`, `auth` |
| Second admin, weak hash, audit tampering | DB constraints/trigger (`db-constraints`) |
| Frontend: token persisted, bearer leaked to other hosts, stale tab after logout | `core/auth/auth.spec.ts` |
| (3.11) Any `/admin` route missing `@Roles('SUPER_ADMIN')`, public, or reachable by a student | route sweep from controller metadata: declared roles, 403 for a student on every route before validation, nothing written (`admin-access`) |
| (3.11) Deactivated admin keeps using a live token | 401 on every `/admin` route at once (`admin-access`) |
| (3.11) Secrets in admin reads | every admin `GET` checked for hashes/tokens (`admin-access`) |
| (3.5–3.8) Editing content students can see; publish racing an edit | `LESSON_PUBLISHED` lock, lesson row locked for publish/video/quiz writes (`admin-videos`, `admin-quizzes`) |
| (3.8) Correct answers leaking | `isCorrect` only in admin quiz API; the student API (Phase 5) must not send it before submission |
| (4.9) A student route missing `@Roles('STUDENT')`, or reachable by the admin / anonymously | route sweep from controller metadata: every non-admin, non-public route except `GET /me` is STUDENT-only; 401 anonymous, 403 admin, nothing written (`student-access`) |
| (4.9) Deactivated student keeps using a live token | 401 on every student route and `/me` at once (`student-access`) |
| (4.2–4.9) Unpublished or locked content reached through a lesson route | 404 for draft lesson / draft or archived course on every `/lessons/:id…` route, `403 LESSON_LOCKED` on locked lessons, no progress row written (`student-access`, `learning`, `video-progress`) |
| (4.3–4.9) One student's progress visible to or changed by another | identity only from the token (no student route takes a student id); per-student states and stats (`student-access`, `learning`) |
| (4.2–4.9) Answers, provider refs or secrets in student responses | every student response checked for `isCorrect`, `providerRef`, hashes, tokens, email/phone (`student-access`, `learning`) |
| (4.3) Faking "watched" (seek to end, one big jump, fast-forward, replay) | server-side segment credit with rate/gap limits, injectable clock (`video-progress`, `watch-rules.spec`) |
| (3.10) Audit tampering through the API | audit API is read-only; DB trigger blocks UPDATE/DELETE (`db-constraints`) |
| (5.3) A 4th attempt in a 3-attempt set; parallel starts | gate in `quiz-engine`, row lock on `LessonProgress`, DB checks `QuizAttempt_number_in_set` and one-OPEN partial index (`quiz`, `quiz-constraints`) |
| (5.3) A failed attempt stored or shown as passed; client-sent score | server grading only, unknown body fields rejected, DB check `passed = earned×100 ≥ pass×total` (`quiz`, `quiz-constraints`, `quiz-engine.spec`) |
| (5.3) Double submit grading twice | row lock + status check → 409 `ATTEMPT_SUBMITTED`, answers written once (`quiz`) |
| (5.3–5.8) Answer key before a pass (`isCorrect`, `correct`, explanations) | student views built without them; sweep over state, open, failed and re-read attempts (`quiz`, `student-access`) |
| (5.3) Another student's attempt | attempts looked up by id **and** student → 404 (`quiz`) |
| (5.4) New attempts without a real rewatch | next set opens only when the new watch cycle is credited by the server; seeking does not count (`quiz-rewatch`) |
| (5.5) Editing questions students already answered | `QUIZ_IN_USE` on every question write, `ON DELETE RESTRICT` on answered questions (`admin-quizzes`, `quiz-constraints`) |
| (6.1–6.8) XP paid twice for one event (retries, parallel requests, backfill reruns) | unique `(studentId, source, sourceId)` ledger key, per-student profile lock, idempotent `award` (`gamification-constraints`, `xp`, `gamification`, `xp-backfill`) |
| (6.1) Editing or deleting XP history | `XpTransaction` append-only trigger (`gamification-constraints`) |
| (6.3–6.8) Client-claimed XP | no student route writes XP/badges/missions; unknown body fields rejected; XP follows only from server-checked learning events (`student-access`) |
| (6.4) Mission farmed more than once a day | one row per student/day/code, ledger key `day:CODE` in Asia/Tashkent (`gamification`) |
| (7.3–7.7) Private data on the leaderboard | rows carry only rank, display name, avatar theme, level, XP, badges, score, isYou — key list asserted, no ids/usernames in the body (`leaderboard`, `student-access`) |
| (7.7) Gaming the ranking (XP inflation, failed attempts, unpublished lessons, rushing many lessons, client-sent scores) | score uses only server-graded passing attempts on published lessons, progress capped at the target, XP not a factor, read-only API and unknown query fields refused (`leaderboard`, `ranking-rules.spec`) |
| (7.4) Unsafe ranking settings | DTO ranges + `settingsProblems` + DB checks (sums 100, factors never reward more attempts), audited (`admin-ranking`, `ranking-constraints`) |
| (6.7) Another student's XP | `/me/progress` uses the token's identity only; admin view behind `SUPER_ADMIN` (`gamification`, `admin-students`, `admin-access`) |

Frontend guards are UX only; every rule above is enforced and tested on the API.

### Spec §17 mandatory scenarios → tests (status after Phase 7)

| # | Scenario | Covered by |
|---|---|---|
| 1 | Student cannot access admin routes | `admin-access` (every `/admin` route), `access-control` |
| 2 | No public account creation | `security-baseline` "only the agreed routes are public" (no sign-up route) |
| 3 | No more than 3 attempts before rewatch | `quiz` (lock after 3, 4th refused), `quiz-rewatch`, `quiz-constraints`, `quiz-engine.spec` |
| 4 | A failed test cannot be marked as passed | `quiz` (next lesson stays locked), `quiz-constraints` (DB check), `quiz-engine.spec` |
| 5 | Rewatch condition before a new attempt set | `quiz-rewatch` (real heartbeats, seeking refused, every set needs its own cycle) |
| 6 | XP cannot be awarded twice | `gamification-constraints` (unique ledger key, append-only), `xp` (parallel awards, double submit), `gamification` (missions once per day, badges once), `xp-backfill` (reruns), `student-access` (no client write path) |
| 7 | Student cannot read another student's private data | `student-access`, `quiz` (other student's attempt → 404), `learning` |
| 8 | Leaderboard exposes no private data | `leaderboard` (exact public key list, no ids/usernames, inactive and admin never listed), `student-access` (secrets sweep incl. `/leaderboard`) |
| 9 | Unauthorised API requests are rejected | `security-baseline` (401 sweep), `admin-access`, `student-access` (401/403 sweeps) |
| 10 | Invalid / expired sessions handled correctly | `security-baseline`, `auth` |

## 6. Video progress (server-validated)

Goal: a student cannot mark a video as watched by seeking to the end or by sending one fake
request.

- Video is split into fixed **segments** (e.g. 10 s). The player sends a **heartbeat** every
  ~10 s with `{ lessonId, position, playing, playbackRate }`.
- The server credits a segment only if the time since that viewing session's previous
  heartbeat is plausible for the distance covered (≤ position delta / max allowed rate + small
  tolerance). Seeking forward credits nothing.
- Watched segments are stored as a compact bitmap per (student, video, watch-cycle).
- "Watched" = credited coverage ≥ **90%** of segments (configurable). Last position is stored
  separately for resume.
- **Rewatch** after a locked attempt set opens a new watch-cycle with an empty bitmap; the same
  coverage rule applies.
- Built in 4.3 (`backend/src/learning/watch-rules.ts`, `video-progress.service.ts`): max rate
  2×, tolerance 3 s, heartbeats < 5 s apart ignored (so tolerance cannot be farmed), gaps
  > 40 s credit nothing, a heartbeat credits the segments its interval touches. Heartbeats of
  one student and lesson are serialised by a row lock on `LessonProgress`. Time comes from an
  injectable `Clock` (fixed clock in e2e tests).
- Frontend (4.5, `features/lessons/player/`): both players emit play / pause / seeked / ended;
  `HeartbeatReporter` sends a heartbeat at once on each event and every 10 s while playing.
  The YouTube player polls the position every second to notice seeks (its API has no seek
  event). Coverage, "watched" and the lesson state shown are always the server's answer.
- This is deterrence, not DRM: a determined user could script heartbeats in real time, but they
  would still have to spend the full real duration.

## 7. Video provider **[decision, Phase 3]**

Decided P3-1, built in 3.6 (`backend/src/video/`). `VideoProviderAdapter` = `normalize(input)`
(pasted link → canonical `providerRef`, or a field error) + `playback(ref)` (`{kind: 'file'|'embed',
src}`). Implementations: `MP4_URL` (https `.mp4`, native `<video>`) and `YOUTUBE` (unlisted video,
iframe via `youtube-nocookie.com`, `enablejsapi=1` for Phase 4 progress). Adapters never call
the provider and store no files; the admin enters the duration. Adding Cloudflare Stream, Bunny
Stream or S3 later = one new adapter + enum value, only after approval. DB stores `provider` +
`providerRef`. Frontend CSP must allow `frame-src https://www.youtube-nocookie.com`,
`script-src https://www.youtube.com` (IFrame API, loaded only on YouTube lessons, P4-5) and
`media-src` for the MP4 hosts. **No CSP is configured yet** (dev server only); it is set up
with the production web server in the deployment phase, with these hosts allowed.

## 8. Quiz engine (summary)

- Questions delivered without correctness data.
- `POST /attempts` (start) and `POST /attempts/:id/submit` run in a serializable transaction:
  check lock state, attempt count in current set, grade server-side, persist answers, update
  lesson completion and award XP atomically.
- Uniqueness: `(studentId, quizId, attemptSet, attemptNumber)`.
- Rules (pass %, attempts per set, rewatch coverage) stored per quiz with global defaults.
- (5.2) The rules are pure functions in `backend/src/learning/quiz-engine.ts`:
  `gradeAttempt` (all-or-nothing per question, weighted by `points`; refuses missing answers,
  unknown questions, options of another question and several options on a single-answer
  question), `isPassing` (`earned × 100 ≥ passingScore × total`, no rounding — same formula
  as the DB check), `attemptGate` (RESUME an open attempt / START n / LOCK_NOW / BLOCKED:
  VIDEO_NOT_WATCHED, QUIZ_LOCKED, QUIZ_PASSED, QUIZ_EMPTY), `submitEffect` (COMPLETE_LESSON /
  LOCK_QUIZ / NONE) and `attemptOrder` (shuffle with an injectable random source; true/false
  options keep their order).
- (5.3) `QuizService` (`backend/src/learning/quiz.service.ts`) loads rows, calls the engine
  and writes inside one transaction that starts with `SELECT … FROM "LessonProgress" … FOR
  UPDATE`; the partial unique index (one OPEN attempt) and the `passed` CHECK back it up.
- (5.4) Rewatch: the heartbeat service promotes `QUIZ_LOCKED → VIDEO_WATCHED` when the watch
  cycle numbered `currentAttemptSet` reaches the required coverage — the same server-side
  crediting as the first watch, so seeking or one big jump never unlocks a set.

## 9. Gamification (summary)

- Append-only `XpTransaction` ledger with unique `(studentId, sourceType, sourceId)` →
  idempotent awards.
- Level derived from total XP and a configurable `Level` threshold table.
- Achievements evaluated by rule handlers after domain events (lesson completed, quiz passed…).
- (6.2) Rules are pure functions in `backend/src/gamification/xp-rules.ts`: `XP` amounts
  (P6-2; lesson XP = the lesson's `xpReward`), `levelFor` (level, progress to the next),
  `tashkentDay` (UTC+5, no DST) and `longestStreak`, `ACHIEVEMENTS` (8 definitions: code,
  title, Lucide icon name, tier, XP, rule over `LearningFacts`) with `newAchievements`, and
  `MISSIONS` (WATCH_VIDEO, TAKE_QUIZ, COMPLETE_LESSON; +10 XP; ledger key `day:CODE`).
- (6.3) `GamificationService` writes awards inside the caller's transaction: lock the
  student's `StudentProfile` row (`FOR UPDATE`, always after the `LessonProgress` lock), skip
  items already in the ledger, insert the rest and add them to `totalXp`. Serialising per
  student means a completion that finishes a module or course always sees the other
  completions; the unique ledger key is the backstop. Quiz submit awards lesson / first-try /
  module / course XP in its own transaction and returns the `RewardSummary`.
- (6.4) `afterEvent(tx, …, events, items, now)` is the single entry point: it completes the
  day's missions for the events (`StudentMission`, Tashkent day), evaluates the achievement
  rules over `facts()` (videos watched, lessons/courses completed, perfect / first-try /
  comeback passes, active days from finished watch cycles and submitted attempts), then pays
  items + missions + achievements through `award`. Called by quiz submit (QUIZ_SUBMITTED,
  LESSON_COMPLETED) and by the heartbeat that finishes a watch cycle (VIDEO_WATCHED).
  `GET /me/progress` reads level, achievements, today's missions and recent XP.
- (6.5) `backfillStudent(studentId, now, dryRun)` pays XP for lessons completed before Phase 6
  (lesson, first-try, modules, courses) and the achievements the records earn — never past
  missions — in one transaction; dry run rolls back. Script `npm run xp:backfill` (dry run by
  default, `-- --apply` to write; prints counts only). Idempotent through the ledger.

## 10. Leaderboard (Phase 7, decisions P7-1…P7-6)

Public leaderboard DTO contains only: rank, publicDisplayName, avatar theme, level, XP, badge
count, score.

- (7.2) "Learning Score" rules are pure functions in `backend/src/leaderboard/ranking-rules.ts`:
  `attemptFactor` (1st / 2nd / later / after rewatch), `scoreParts` (quality, progress capped at
  the target, consistency, achievements — each 0–1; course boards have no achievements part),
  `learningScore` (0–1000, rounded down, weights from `RankingConfig`), `rankStudents`
  (ties: quality, lessons, reached earlier, display name, key — a total order) and
  `periodWindow` (Tashkent week from Monday, month from the 1st, all time = completions ever +
  consistency over the last 28 days; consistency counts only the days elapsed so far).
- (7.3) `LeaderboardService` builds the facts per board with a handful of queries (passing
  attempts in the period on published lessons of the board, finished watch cycles and
  submitted attempts in the consistency window, badges, profile XP), ranks them with the
  rules and keeps the ranked list 60 s per board key (`invalidate()` clears it when settings
  change). Only `rank`, display name, avatar theme, level, XP, badge count, score and `isYou`
  leave the service; ids stay internal.
- (7.4) `AdminRankingService` validates with `settingsProblems` (same rules as the DB checks),
  updates the single row in a transaction with an audit entry listing only the changed fields,
  then calls `LeaderboardService.invalidate()`.

## 11. Coding games (Phase 8, decisions P8-1…P8-7)

Blockly (framework-agnostic, Apache-2.0) in the browser. Blocks compile to a small JSON
instruction list executed by our own step interpreter (no `eval`, no generated JS), with step
and loop limits. Server validates level completion by replaying the instruction list against
the level definition.

- (8.2) `backend/src/games/maze-engine.ts` — instructions `move`, `turnLeft`, `turnRight`,
  `repeat {times 1–10, body}`, `whileNotGoal {body}`, `if {cond wallAhead|pathAhead|pathLeft|
  pathRight, then, else?}`. `checkProgram(unknown, level)` validates untrusted JSON (known
  blocks and fields only, blocks allowed by the level, ≤ 50 blocks, nesting ≤ 5, no empty
  loops); `runProgram` runs it deterministically (every executed instruction = 1 step, ≤ 200;
  outcomes goal / crash / stopped / limit; frames for animation); `starsFor` (P8-5).
  `maze-levels.ts` holds the 12 levels. Both files have **identical copies** in
  `frontend/src/app/features/games/engine/`; `engine-copies.spec.ts` fails if they drift.
- (8.3) `GamesService`: `checkProgram` → `runProgram` on the server for every submitted run;
  inside one transaction (student profile lock) a `goal` run upserts `GameLevelProgress` (keeps
  the best block count and stars) and calls `afterEvent` with a `GAME` XP item (paid once by the
  ledger key) so badges follow. Levels unlock in order; failed runs write nothing.
- (8.4) Frontend `features/games/blockly/`: `robo-blocks.ts` defines the blocks (start hat
  "when Run is pressed", move, turn left/right, repeat 1–10, repeat until the flag, if / if-else
  with four conditions), a flyout toolbox with only the level's blocks, a Blockly theme built
  from the design tokens at runtime (renderer `thrasos`, not a Scratch look) and `toProgram`,
  which turns the blocks under the start block into engine JSON (loose blocks are ignored and
  counted). `RoboWorkspace` injects Blockly (`blockly/core` + English messages) and emits the
  program on every change. Blockly is imported only by the games feature, so it lands in the
  lazy games chunk.
- Achievements are now 10 (`FIRST_PROGRAM`, `MAZE_MASTER` added, P8-5); the all-time
  leaderboard's badge part divides by the number of definitions, so it is badges / 10.

## 11b. Admin analytics (Phase 9, decisions P9-1…P9-4)

- `backend/src/admin/analytics/`: `analytics-rules.ts` (pure: Tashkent day series, wrong-answer
  rate, inactivity rule; unit-tested), `AdminAnalyticsService` (reads existing tables only — no
  migration, no aggregate tables; result cached 60 s, clock injected for tests) and
  `GET /admin/analytics` behind `@Roles('SUPER_ADMIN')`. Students appear by public display name
  only. The admin access sweep covers the route automatically.
- Frontend `features/admin/analytics/`: `AnalyticsApi`, `ck-bar-chart` (own SVG, token colours,
  accessible description and per-bar tooltips) and the page. No chart library (P9-1).
- Limits: the course section loads every lesson-progress row into memory; fine for a school-size
  platform with the 60 s cache, to be re-measured in Phase 10.
- Not in Phase 9: i18n (uz/ru/en) — separate phase (P9-2); CSV export (P9-4).

## 11c. Security review (Phase 10, task 10.1 — 2026-12-17)

Code-level review against spec §15 and the OWASP top risks. Nothing was run against a deployed system.

| Area | Result |
|---|---|
| Passwords | argon2 hashing, password policy, no registration endpoint, one SUPER_ADMIN (DB-enforced) — OK |
| Tokens | HS256 pinned with issuer/audience on sign and verify; the guard also checks the session family in the DB (logout/deactivation immediate); role read from the DB — OK |
| Refresh cookie | `httpOnly`, `SameSite=Strict`, `Secure` when `NODE_ENV=production`, restricted `path`, Origin check on refresh/logout — OK |
| Authorization | default-deny global guard + `@Roles`; route-inventory and admin access sweeps fail on any unreviewed route; student routes take the student id from the token only, never from the URL — OK |
| Injection | no `*Unsafe` raw SQL; the 8 raw queries are tagged templates with bound `::uuid` parameters; DTOs whitelist and reject unknown fields — OK |
| Errors and logs | one filter: unexpected errors become a generic `INTERNAL_ERROR` with a request id, stacks only in the server log; no `console.*`; env validation never echoes values — OK |
| Secrets | no secrets in tracked files (`git grep`), only `backend/.env.example` is tracked — OK |
| CORS | none, same-origin design — OK |
| Dependencies | `npm audit`: 22 findings (3 high, 18 moderate, 1 low), all in development tooling: `prisma` CLI → `effect` (ReDoS in `Schema.TemplateLiteral`, high; used by the CLI's config loader, never by the API at run time), `jest` → `glob`/`minimatch`, `@nestjs/cli` → `minimatch`. Installed versions of `jest` and `@nestjs/cli` are already the latest; the "fixes" npm offers are downgrades (`prisma@6.12.0`) and were not applied. Re-check at every release; do not install dev tooling in the production image |

Findings to act on (none is exploitable today, all are hardening):
- **F1 (✅ 10.4)** with `NODE_ENV=production` the API now refuses to start unless `FRONTEND_ORIGIN` is a bare `https://` origin that is not localhost, `JWT_ACCESS_SECRET` is not a placeholder (≥ 12 distinct characters, no `change-me`/`secret`/`password`… words), `DATABASE_URL` has no placeholder, and `TRUST_PROXY ≥ 1`. The messages name the variable, never the value; a failed start exits with code 1. Production logging omits debug lines. `GET /api/v1/health` (public, 503 when the database is down), the demo-student refusal in the seed and `enableShutdownHooks()` (SIGTERM closes HTTP, then the database pool) already existed. `.env.example` now lists every variable. Migration procedure: `npm run prisma:status` then `npm run prisma:deploy` (never `migrate dev`/`reset` on a server); the full sequence goes into the runbook (10.7).
- **F2 (✅ 10.2)** only the auth endpoints were rate-limited. Now `StudentLimitGuard` (global, after authentication) enforces per-student limits on five write routes marked `@StudentLimit(name)`; the table is `common/student-limit.ts`, counters use the same in-memory throttler storage (P10-2). A classroom behind one IP is therefore unaffected, and one student on two devices shares one budget.
- **F3 (✅ 10.3, enforcement pending the admin check)** the Angular site is static files served by the reverse proxy (P10-1), so its headers live in `deploy/security-headers.conf` (Nginx snippet): CSP with `script-src 'self' https://www.youtube.com` (IFrame API), `frame-src https://www.youtube-nocookie.com`, `media-src https:` (admin-pasted MP4 links), `img-src https:` (admin-pasted cover URLs), `connect-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, plus `nosniff`, `Referrer-Policy`, `Permissions-Policy`; HSTS is written but commented out until the real domain serves HTTPS. To make `script-src` free of `'unsafe-inline'` the production build no longer inlines critical CSS (`inlineCritical: false` removes Angular's inline `<script>`); `style-src` keeps `'unsafe-inline'` because Angular and Blockly inject `<style>` at run time. `npm run check:csp` (frontend) fails if `index.html` gets an inline script, loads an unlisted host or the policy loosens. Checked in a real browser with the policy **enforced** (static server + API proxy on one origin, test database): login, dashboard, YouTube lesson player and the Robo Maze/Blockly page ran with no violations, while an injected external script and `eval` were blocked. Admin pages (dashboard, students, courses, course, lesson editor with the YouTube preview, analytics, ranking, audit log) were exercised in the final check of 10.8 with the policy enforced and produced no violations. The shipped line stays `Report-Only` until the first real HTTPS check (DEPLOYMENT.md §4); not yet seen with a real third-party MP4 or cover image.
- **F4 (✅ 10.7)** counters of the rate limiter are in memory: correct only with one API instance and a matching `TRUST_PROXY`; stated in the runbook.

## 12. Environments

- `development`: local PostgreSQL, `.env` (git-ignored) based on `.env.example`.
- `production`: **[decision, Phase 10]**.
