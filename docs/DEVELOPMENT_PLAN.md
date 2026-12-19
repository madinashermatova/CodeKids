# Development Plan

Legend: ✅ done · 🔄 in progress · ⏸ awaiting approval · ⬜ not started

## Current status

**Phase 1 — Architecture & design system: ✅ done** (approved 2026-12-12 with decisions D1–D4;
screens accepted by the Product Owner 2026-12-14).
**Phase 2 — Authentication & core foundation: ✅ done** (accepted by the Product Owner 2026-12-14)
(approved 2026-12-14 with decisions P2-1 auth strategy, P2-2 dependencies, P2-3 first migration,
P2-4 dev-only demo student). All tasks 2.1–2.8 done.
**Phase 3 — Admin panel: ✅ done** (approved 2026-12-14 with decisions P3-1…P3-7; accepted by
the Product Owner 2026-12-15). All tasks 3.1–3.11 done.
**Phase 4 — Student platform: ✅ done** (approved 2026-12-15 with decisions P4-1…P4-7; accepted
by the Product Owner 2026-12-15). All tasks 4.1–4.9 done.
**Phase 5 — Quiz engine: ✅ done** (approved 2026-12-15 with decisions P5-1…P5-9; accepted by
the Product Owner 2026-12-16). All tasks 5.1–5.8 done.
**Phase 6 — Gamification: ✅ done** (approved 2026-12-16 with decisions P6-1…P6-8; accepted by
the Product Owner 2026-12-16). All tasks 6.1–6.8 done.
**Phase 7 — Leaderboard: ✅ done** (approved 2026-12-16 with decisions P7-1…P7-6; accepted by
the Product Owner 2026-12-16). All tasks 7.1–7.8 done.
**Phase 8 — Coding games: ✅ done, accepted 2026-12-17** (approved 2026-12-16 with decisions P8-1…P8-7).
All tasks 8.1–8.8 done; Phase 8 accepted by the Product Owner on 2026-12-17. Phase 9 plan proposed, awaiting approval. Open item: browser run of all 12 levels (see CHANGELOG 8.7).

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

## Phase 3 — Admin panel ✅
Decisions (approved 2026-12-14):
P3-1 video: `VideoProvider` adapter with free providers only — `MP4_URL` and `YOUTUBE`
(unlisted, `youtube-nocookie.com`); duration entered by the admin; no paid provider without
approval · P3-2 hard delete only for never-published DRAFT content, otherwise archive ·
P3-3 password reset: server-generated child-friendly password shown once (or admin-typed,
policy-checked), all sessions revoked · P3-4 no new UI libraries (own tables/forms, ↑/↓
reordering, plain-text descriptions) · P3-5 question images by URL only (no uploads yet) ·
P3-6 translations deferred · P3-7 additive migration; SQL shown to the PO before it is applied
to the dev database.
- ✅ 3.1 Content tables migration (Course, CoursePrerequisite, Module, Lesson, Video, Quiz,
  Question, AnswerOption) + DB constraint tests
- ✅ 3.2 Admin students API (list/search/paginate, create, edit, activate/deactivate, reset password, audit)
- ✅ 3.3 Admin layout + dashboard (real counts)
- ✅ 3.4 Students UI
- ✅ 3.5 Courses/modules/lessons API (CRUD, ordering, prerequisites with cycle check, publish rules)
- ✅ 3.6 Video provider adapter + attach video API
- ✅ 3.7 Courses/modules/lessons UI
- ✅ 3.8 Quiz API (settings, questions, options, per-type validation)
- ✅ 3.9 Quiz editor UI
- ✅ 3.10 Audit log viewer
- ✅ 3.11 Admin access tests (every /admin route swept), docs, Phase 3 report

## Phase 4 — Student platform ✅
Decisions (approved 2026-12-15):
P4-1 no enrolment table: every student sees all PUBLISHED courses; "My courses" = courses the
student has started · P4-2 video check: heartbeat every 10 s, max rate 2×, 3 s tolerance,
seeking credits nothing, "watched" = the video's `requiredCoverage` (default 90%) · P4-3
lessons open in order: the next lesson opens when the previous one is **completed** (quiz
passed, Phase 5) — no temporary "video watched" shortcut · P4-4 a course is locked until its
prerequisite courses are completed; its description stays visible · P4-5 YouTube IFrame API
script loaded only on lesson pages with a YouTube video; CSP allows the YouTube hosts · P4-6
profile: student chooses only the avatar theme; names, display name and password are changed
by the admin · P4-7 dashboard shows real data only; XP, missions, leaderboard preview and
achievements become "coming soon" cards (no mock data).
- ✅ 4.1 Progress tables migration (LessonProgress, VideoWatchCycle); SQL approved by the PO, applied to dev
- ✅ 4.2 Student content API (published only, lock rules, never `isCorrect`)
- ✅ 4.3 Video progress API (heartbeats, segment credit, watched state, resume) + cheating tests
- ✅ 4.4 Catalog and course page UI
- ✅ 4.5 Lesson page on the API: MP4 and YouTube players, heartbeats
- ✅ 4.6 Dashboard on real data (`GET /me/dashboard`)
- ✅ 4.7 Profile page (`PUT /me/avatar`)
- ✅ 4.8 Admin: student progress on the student page (`GET /admin/students/:id/progress`)
- ✅ 4.9 Student access tests (every student route swept), docs, Phase 4 report

## Phase 5 — Quiz engine ✅
Quiz delivery, server grading, 3-attempt sets, 80% pass, rewatch unlock, results and
explanations, full scenario tests.

Decisions (approved 2026-12-15):
P5-1 additive migration: `QuizAttempt` (student, quiz, attempt set, attempt number 1…N,
OPEN/SUBMITTED, stored question/option order, score, passed, timestamps; unique per
student/quiz/set/number; at most one OPEN attempt per student and quiz) and `QuizAnswer`
(attempt, question, selected options, correct, points); RESTRICT foreign keys, CHECK
constraints; SQL shown to the PO before the dev DB · P5-2 starting an attempt counts it;
an open attempt is resumed with the same questions; no time limit; all questions answered,
submitted at once; questions sent without `isCorrect`; `shuffleQuestions` shuffles questions
and options per attempt (order stored) · P5-3 all-or-nothing per question (exact option set),
weighted by `points`; pass when `earned × 100 ≥ passingScore × total`; quiz settings read at
attempt start · P5-4 failed attempt shows score and which questions were wrong, no correct
answers or explanations; after passing everything is shown · P5-5 the Nth failure of a set
locks the quiz (QUIZ_LOCKED, `currentAttemptSet` + 1 = new watch cycle from 0%); reaching the
required coverage again → VIDEO_WATCHED → new set · P5-6 passing completes the lesson and
opens the next; a passed quiz cannot be retaken (409), its result stays viewable; **no XP in
Phase 5** — Phase 6 adds idempotent XP events with a one-off backfill for completed lessons ·
P5-7 changing questions of a quiz that has attempts → `409 QUIZ_IN_USE`; settings stay
editable for new attempts · P5-8 start and submit run in a transaction holding the
`LessonProgress` row lock; double submit / parallel start → 409, never duplicates · P5-9 the
Phase 1 quiz components move onto the API; mock server and session removed; dashboard gets a
real "Quiz success" stat.
- ✅ 5.1 Quiz attempts migration (QuizAttempt, QuizAnswer); SQL approved by the PO
- ✅ 5.2 Grading and attempt-set rules (pure functions + unit tests)
- ✅ 5.3 Student quiz API (state, start/resume, submit, result) + integrity tests
- ✅ 5.4 Rewatch unlock (new watch cycle → new attempt set) + full-cycle test
- ✅ 5.5 Admin: QUIZ_IN_USE guard, quiz results in student progress, average score
- ✅ 5.6 Quiz panel on the lesson page (real API)
- ✅ 5.7 Quiz success on dashboard/profile; course states; browser check
- ✅ 5.8 Full scenario tests, docs, Phase 5 report

## Phase 6 — Gamification ✅
XP ledger, levels, achievements, badges, rewards, daily missions, avatar customisation.

Decisions (approved 2026-12-16):
P6-1 one additive migration: append-only `XpTransaction` ledger, unique per (student, source,
source id) so an event can never pay twice; `StudentProfile.totalXp` updated in the same
transaction; `Level` threshold table; `StudentAchievement`; `StudentMission`; SQL shown to the
PO before the dev DB; achievement definitions live in code · P6-2 XP: lesson completed = the
lesson's `xpReward` (default 50); quiz passed on the first attempt +20; module completed +100;
course completed +300; daily mission +10; achievement 25–100; no XP for repeats · P6-3 levels
1–10 at 0/100/250/450/700/1000/1400/1900/2500/3200 XP, stored in the DB (no admin editor yet) ·
P6-4 eight achievements (first lesson, first quiz, perfect score, first-try pass, 5 lessons,
course completed, comeback after rewatch, 3-day streak) with Lucide icons and bronze/silver/
gold tiers · P6-5 three fixed daily missions (finish a video, complete a lesson, pass a quiz),
+10 XP each; days and streaks in Asia/Tashkent · P6-6 one-off idempotent backfill for earlier
completions, run on the dev DB with PO approval · P6-7 not in this phase: avatar accessories
(need original art), leaderboard (Phase 7, formula needs approval; page stays labelled mock),
manual admin XP · P6-8 UI: XP/level-up/new badges on the quiz result; dashboard level, XP
progress, missions, recent achievements; Rewards page; profile level and badges; admin student
XP and achievements, dashboard totals.
- ✅ 6.1 Gamification migration (ledger, levels, achievements, missions); SQL approved by the PO
- ✅ 6.2 XP / level / achievement / mission rules (pure functions + unit tests)
- ✅ 6.3 Award XP when a quiz is passed (lesson, first try, module, course) in the same transaction
- ✅ 6.4 Achievements, daily missions, `GET /me/progress`
- ✅ 6.5 One-off backfill for earlier completions
- ✅ 6.6 Frontend: quiz result rewards, dashboard, Rewards page, profile
- ✅ 6.7 Admin: student XP and achievements, dashboard totals
- ✅ 6.8 Idempotency and access tests (spec §17.6), docs, Phase 6 report

## Phase 7 — Leaderboard ✅
Ranking formula proposal ⏸ → overall/weekly/monthly/course boards, tie-breakers, privacy.

Decisions (approved 2026-12-16):
P7-1 "Learning Score" 0–1000 = 1000 × (0.4·Q + 0.3·P + 0.2·C + 0.1·A): Q quality = mean over
lessons completed in the period of (passing score × attempt factor: 1st 1.0, 2nd 0.85, 3rd and
later 0.7, after a rewatch 0.6); P progress = completed lessons / target, capped at 1 (week 5,
month 20; all time = share of the published curriculum); C consistency = active days / days in
the period (Asia/Tashkent; all time = last 28 days); A achievements = badges / 8 (week/month:
earned in the period, capped at 3). No speed component. Weights, targets and factors in one
`RankingConfig` row (additive migration, SQL shown to the PO), editable by the admin (weights
sum to 100 %, audited) · P7-2 boards: week (Monday 00:00 Tashkent), month, all time, per
course (course: 45 % Q + 35 % P + 20 % C, P = share of the course's lessons); active students
only; week/month need ≥ 1 lesson completed in the period; admins never listed · P7-3 ties:
higher Q, then more lessons, then reached the score earlier, then display name · P7-4 public
rows: rank, publicDisplayName, avatar theme, level, XP, badge count, score — no ids or account
data; the student also sees their own row, score breakdown and the gap to the next place ·
P7-5 computed on request with SQL aggregates, cached 60 s; no snapshot table yet · P7-6 UI:
real `/leaderboard` (week/month/all time + course filter, podium, own row), dashboard preview
(top 3 + own place), admin "Ranking settings" screen.
- ✅ 7.1 Ranking settings migration (`RankingConfig` with defaults); SQL approved by the PO
- ✅ 7.2 Score, normalisation, tie-breakers (pure functions + unit tests, incl. the worked examples)
- ✅ 7.3 Leaderboard API (periods, course boards, own row and breakdown, cache)
- ✅ 7.4 Admin ranking settings API (validation, audit)
- ✅ 7.5 Frontend: `/leaderboard` on the API; mock removed
- ✅ 7.6 Frontend: dashboard preview, admin settings screen
- ✅ 7.7 Privacy and anti-cheating tests (spec §17.8), full checks, browser
- ✅ 7.8 Docs, Phase 7 report

**Phase 11 — Multilingual interface: ✅ done, accepted 2026-12-17** (11.8 admin panel translation deferred by decision P11-6).

## Phase 8 — Coding games ✅
First Blockly-based game prototype with constrained client-side interpreter ⏸.

Decisions (approved 2026-12-16):
P8-1 new frontend dependency `blockly` (Apache-2.0, 13.x), loaded only on `/games`; original
theme from our tokens (no Scratch look) · P8-2 blocks compile to a small JSON instruction list
(move, turn, repeat n, while not at goal, if wall ahead) run by our own step interpreter — no
`eval`, no generated JS; limits 200 steps, nesting 5, 50 blocks; the same pure TypeScript
interpreter runs in the browser (animation) and on the server (replays the submitted program
against the level, so only verified solutions pay) · P8-3 first game "Robo Maze" with our robot
mascot, 12 levels (sequence 1–4, loops 5–8, conditions 9–12), unlocked in order, independent of
courses; level definitions in code; admin level editor later · P8-4 one additive migration:
`GameLevelProgress` (student, level code, first completion, best block count, stars 1–3) and
`XpSource.GAME`; individual runs are not stored; SQL shown to the PO · P8-5 first completion
of a level +15 XP (ledger-idempotent); stars 3/2/1 by block count, cosmetic; no effect on the
leaderboard; badges "First program" and "Maze master" (10 badges total) · P8-6 UI: `/games`
level map (locks, stars), level page (Blockly workspace + maze, Run / Step / Reset, speed,
reduced-motion without animation, plain-language hints), result with stars, XP and "Next
level"; dashboard card replaces "Coming soon" · P8-7 known limits: dragging blocks needs a
pointer (Run etc. work by keyboard); designed for tablet/desktop, zoom on phones.
- ✅ 8.1 Game progress migration (`GameLevelProgress`, `XpSource.GAME`); SQL approved by the PO
- ✅ 8.2 Shared interpreter + 12 level definitions (pure functions + unit tests)
- ✅ 8.3 Games API (levels and state, submit → server replay → XP, badges, mission) + anti-cheat tests
- ✅ 8.4 Frontend: `blockly` dependency, lazy-loaded, original theme and blocks
- ✅ 8.5 Frontend: maze view, animation, Run / Step / Reset, hints
- ✅ 8.6 Frontend: level map, result screen, dashboard card
- ✅ 8.7 Tests, bundle size check, browser check
- ✅ 8.8 Docs, Phase 8 report

## Phase 9 — Analytics & polish ✅ done, accepted 2026-12-17
Decisions (approved 2026-12-17): P9-1 charts are our own SVG/CSS, no chart library · P9-2 i18n
(uz/ru/en, `@jsverse/transloco`) is **not** part of Phase 9 — separate phase, to be planned ·
P9-3 statistics are computed per request from existing tables, cached 60 s, no migration ·
P9-4 no CSV export for now.
- ✅ 9.1 Analytics API (`GET /admin/analytics`: activity, courses, hard questions, games, inactive students)
- ✅ 9.2 Backend tests with exact numbers (rules unit tests + `admin-analytics.e2e-spec.ts`)
- ✅ 9.3 Admin "Analytics" page (`/admin/analytics`, sidebar item, SVG charts)
- ✅ 9.4 Polish pass: loading/error/empty states, mobile and keyboard, reduced motion, hard-coded values
- ✅ 9.5 Tests, bundle check, docs, Phase 9 report (browser check of 8.7/9.3/9.4 still open: port 3000 busy)

## Phase 10 — Security, testing & deployment ✅ done, accepted 2026-12-17
Decisions (approved 2026-12-17): P10-1 target = one Linux VPS, reverse proxy (Nginx/Caddy), API and
Angular static files on one origin; no paid service chosen or account created without the PO · P10-2
rate-limit counters stay in memory (one API instance, no Redis) · P10-3 CI on GitHub Actions · P10-4
daily `pg_dump` + retention, storage place decided with the hosting · P10-5 i18n is a separate phase.
- ✅ 10.1 Security review (dependency audit, auth, cookies, authz, injection, errors, secrets) → ARCHITECTURE §11c
- ✅ 10.2 Rate limits for heartbeat, quiz and game writes (per student) + tests (F2)
- ✅ 10.3 CSP and security headers (`deploy/security-headers.conf`, `npm run check:csp`); student pages verified enforced in the browser, admin pages still to check before switching from Report-Only (F3)
- ✅ 10.4 Production configuration: stricter env validation (F1), migrate-deploy procedure, health, logging
- ✅ 10.5 CI (GitHub Actions, `.github/workflows/ci.yml`; first real runs 2026-12-17: two early failures were real drift in the engine copy test, fixed; later runs green)
- ✅ 10.6 Backup and restore scripts (`deploy/backup.sh`, `restore.sh`, `pg-env.sh`); restore verified against the dev database's dump (identical row counts)
- ✅ 10.7 Deployment guide and runbook (`docs/DEPLOYMENT.md`, `deploy/` configs); written only, nothing deployed
- ✅ 10.8 Final full test run and browser checks, Phase 10 report (accepted 2026-12-17)


## Phase 11 — Multilingual interface (i18n: en, uz, ru) ✅ done, accepted 2026-12-17
Decisions (approved 2026-12-17): P11-1 library `@jsverse/transloco` (runtime switching, no reload) ·
P11-2 languages `en`, `uz` (Latin), `ru`; before sign-in: browser language if supported, else English ·
P11-3 student choice stored in `StudentProfile.locale` (`PUT /me/locale`), before sign-in in `localStorage`;
account language wins after sign-in · P11-4 backend stays language-neutral: errors, achievements,
missions and maze levels are translated in the frontend by their `code`, English text stays the fallback ·
P11-5 admin-authored content (courses, lessons, questions) is NOT translated in this phase (P3-6 continues) ·
P11-6 admin panel stays English (11.8 optional, later) · P11-7 `uz`/`ru` dictionaries are drafted by Claude and
marked "needs native review" until a native speaker approves them; plurals via a small `Intl.PluralRules` helper,
no extra dependency · admin chooses the language when creating a student (default `uz`).
- ✅ 11.1 Foundation: Transloco, language service, persistence, `<html lang>`, switcher, key-coverage check
- ✅ 11.2 Backend: `PUT /me/locale` (`locale` was already in `/me`; admin create/update already accepted `locale`), tests
- ✅ 11.3 Shell and sign-in: login, student layout/sidebar/tab bar, page titles, dashboard and its widgets, level card, medals, leaderboard row, `Translator` (plurals, `Intl` relative time, error-code table), account language applied after sign-in and saved on switch
- ✅ 11.4 Learning flow: course catalog and page, lesson page (lock reasons, video notices), quiz panel/question/result, profile; XP source names; error codes for lessons and quizzes
- ✅ 11.5 Gamification: rewards page, leaderboard (filters, podium, score breakdown), achievements and missions by code, XP history lines
- ✅ 11.6 Games: level map and level page, Blockly blocks and editor texts, engine refusal reasons, hints, level titles and goals by code
- ✅ 11.7 Dictionaries checked: placeholder parity guard, avatar labels, locale-aware relative time; all student-facing text covered (unused `coming-soon`, `GamesPromo`, `WeeklyActivity` left as they are)
- ⬜ 11.8 (optional, later) Admin panel translation
- ✅ 11.9 Final: browser check at 375 px in 3 languages, Blockly in ru, tests, build, CSP, docs (11.8 admin panel deferred by decision)

## Phase 12 — Clean-up & quality ✅ done
Decisions (approved 2026-12-17): P12-1 delete unused components/constants · P12-2 compact language selector on phones ·
P12-3 browser check of Robo Maze levels · P12-4 translation review sheet for native speakers.
- ✅ 12.1 Removed `GamesPromo`, `WeeklyActivity`, `coming-soon`, `TIER_LABEL`, `XP_SOURCE_LABEL` and the dead dashboard view models
- ✅ 12.2 Language selector shows EN / UZ / RU on screens narrower than 640 px (page title keeps its room)
- ✅ 12.3 Robo Maze: all 12 levels run through Blockly blocks → program → engine (new spec); levels 1, 5, 9 played by hand in the built app
- ✅ 12.4 `docs/I18N_REVIEW.md` (key / en / uz / ru table) for native-speaker review
- ✅ 12.5 Final run and report (open: level 10–12 hand play, native review of uz/ru)

## Phase 14/15 — Dark/light theme, demo accounts, code-studio look ✅ done, Phase 15 accepted 2026-12-19
Approved 2026-12-18: **A** dark/light theme · **B** permanent demo logins. **C** (code-studio look, tracks, animation catalogue, mono font, course "track" field) is NOT approved yet and needs its own plan.
- ✅ 14.1 `ThemeService` (follows the device until a choice is made; stored in `localStorage` `ck.theme`; `data-theme` on `<html>`), `ThemeToggle` button in the student bar, admin bar and sign-in page; Blockly editor re-themed on switch
- ✅ 14.2 Dark semantic tokens in `_tokens.scss`; new tokens `--ck-color-brand`, `--ck-color-heading`, `--ck-color-primary-tint`; tints mix with the surface; hard-coded palette uses replaced
- ✅ 14.3 `npm run db:seed:demo` (`demo.admin`, `demo.student`); refuses `NODE_ENV=production` and any database not on this machine; never changes existing accounts
- ✅ 14.4 Phase 15 approved 2026-12-19 (P15-1 track field with migration · P15-2 JetBrains Mono self-hosted · P15-3 animation switch in the profile · P15-4 staged order)
- ✅ 15.1 Motion base: `MotionService` + profile switch (`data-motion="off"`), JetBrains Mono (`@fontsource-variable/jetbrains-mono`, self-hosted), cards fly in, progress bars fill in, stat numbers pop
- ✅ 15.2 Terminal greeting in the hero (typed line, blinking caret, drifting code symbols)
- ✅ 15.3 `Course.track` (migration, admin form, API, catalog/course badges) and dashboard "My tracks" strip from the real catalog; original `</>`, `{ }`, `JS`, `TS` chips, no brand logos
- ✅ 15.4 "Commit" pulse on a passing quiz ring
- Course track is empty for existing courses: the admin sets it.

## Phase 16 — Activity heatmap ✅ done (awaiting acceptance)
Approved 2026-12-19: P16-1 day boundary · P16-2 12 weeks · P16-3 streak from XP days, yesterday's run stays alive · P16-4 dashboard after the tracks block.
**P16-1 changed during build:** UTC was approved, but the code already has `tashkentDay()` for daily missions and the STREAK_3 badge; using UTC would put heatmap days and missions on different days, so the heatmap uses the same Asia/Tashkent day. PO to confirm.
- ✅ 16.1 `GET /me/activity` (from `XpTransaction`, no migration), `currentStreak`/`buildActivity` rules + unit tests, e2e test
- ✅ 16.2 `ActivityHeatmap` card on the dashboard (real data, 5 levels, tooltips + text summary, animated, hidden on error)

## Phase 13 — Real deployment 🔄 (paused by the PO: "not now")
Decisions (approved 2026-12-18): P13-1 one Linux VPS (provider by the PO) · P13-2 Caddy recommended, Nginx alternative ·
P13-3 one domain/subdomain, API and frontend on one origin · P13-4 daily `pg_dump`, 14 days, stored off-server (PO decides where) ·
P13-5 CSP enforcing and HSTS only after the first real HTTPS check, with PO consent · P13-6 empty production database,
one SUPER_ADMIN, no demo data. Claude creates no accounts, pays nothing and puts nothing on production alone.
- ✅ 13.1 Offline review of runbook/configs/CI; fixes: Nginx `http2`, Caddy HSTS, DB password note; CI confirmed running on GitHub
- ⬜ 13.2 Server setup (PO needs VPS, domain, backup place)
- ⬜ 13.3 First release (migrate, seed SUPER_ADMIN typed by the PO)
- ⬜ 13.4 Verification (DEPLOYMENT.md §4)
- ⬜ 13.5 Real backup + restore proof
- ⬜ 13.6 CSP/HSTS decision, docs, report

