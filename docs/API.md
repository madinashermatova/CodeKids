# API Conventions

Status: Phase 1 conventions. Endpoints are documented here as each one is implemented —
nothing below the "Endpoints" heading exists until its phase ships.

## Basics

- Base path: `/api/v1`. JSON only (`Content-Type: application/json`).
- Resource names plural, kebab-case: `/courses/:courseId/modules`.
- Admin endpoints under `/api/v1/admin/...`, all require role `SUPER_ADMIN`.
- Student endpoints use `/me/...` for "my" data (`/me/progress`, `/me/rewards`) — a student
  never passes their own id, so they cannot ask for someone else's.
- IDs are UUIDs; invalid UUIDs → `400`.
- Timestamps ISO-8601 UTC.

## Auth

- `Authorization: Bearer <accessToken>` on every non-public request.
- Refresh token only in the httpOnly cookie `ck_refresh` (path `/api/v1/auth`).
- `401` → client tries one refresh, then redirects to login.
- `403` → authenticated but not allowed (e.g. student on admin route).
- `429 RATE_LIMITED` on `/auth/*` when a limit is hit; header `Retry-After-<limit>` gives the
  seconds to wait (`loginUser`, `loginIp`, `session`). Responses also carry
  `X-RateLimit-Limit/Remaining/Reset-<limit>` headers.
- `429 RATE_LIMITED` also on student write routes, per signed-in student (not per IP), sliding
  one-minute window, standard `Retry-After` header in seconds, counted before validation (since 10.2):
  video heartbeat 30 · quiz start 10 · quiz submit 10 · game run 30 · avatar change 20. Reads are
  not limited. Message: "You are doing that too fast. Please wait a moment and try again."

## Responses

Single resource:
```json
{ "data": { ... } }
```
Collections (paginated):
```json
{ "data": [ ... ], "meta": { "page": 1, "pageSize": 20, "total": 134 } }
```
Query: `?page=1&pageSize=20&sort=createdAt:desc&search=...` (`pageSize` max 100).

## Errors

```json
{
  "error": {
    "code": "QUIZ_LOCKED",
    "message": "Watch the lesson video again to unlock new attempts.",
    "details": [ { "field": "username", "issue": "must be at least 3 characters" } ],
    "requestId": "c0a8..."
  }
}
```

| HTTP | Typical `code` |
|---|---|
| 400 | `VALIDATION_ERROR` |
| 401 | `UNAUTHENTICATED`, `INVALID_CREDENTIALS`, `SESSION_EXPIRED` |
| 403 | `FORBIDDEN`, `ACCOUNT_DISABLED` |
| 404 | `NOT_FOUND` |
| 409 | `CONFLICT`, `ATTEMPT_ALREADY_SUBMITTED`, `QUIZ_LOCKED`, `VIDEO_NOT_WATCHED` |
| 429 | `RATE_LIMITED` |
| 500 | `INTERNAL_ERROR` (no stack traces or SQL in responses) |

`code` values are stable and used by the frontend for translated messages.

## Endpoints

Every response carries `X-Request-Id` (a well-formed incoming one is reused); error bodies
repeat it as `error.requestId`.

### `GET /api/v1/health` — public · since 2.1 (DB check since 2.2)
Health probe. Reveals no versions or configuration.
```json
{ "data": { "status": "ok", "database": "up", "uptimeSeconds": 42 } }
```
`503 SERVICE_UNAVAILABLE` when the database is unreachable.

### `POST /api/v1/auth/login` — public · since 2.4
Body `{ "username": string (1–64), "password": string (1–128) }` — no other fields allowed.
Username is case-insensitive.
```json
{ "data": { "accessToken": "<jwt>", "expiresIn": 900,
            "user": { "id": "…", "username": "aziza.k", "role": "STUDENT", "displayName": "Aziza K." } } }
```
Also sets cookie `ck_refresh` (HttpOnly, SameSite=Strict, Path=/api/v1/auth, Secure in
production, expires with the session). Errors: `401 INVALID_CREDENTIALS` (same message for an
unknown user and a wrong password), `403 ACCOUNT_DISABLED` (only after a correct password),
`400 VALIDATION_ERROR`.

### `POST /api/v1/auth/refresh` — cookie · since 2.4
No body. Requires the `ck_refresh` cookie and `Origin` equal to `FRONTEND_ORIGIN` (else
`403 FORBIDDEN`). Rotates the cookie and returns the same shape as login. Errors (cookie is
cleared): `401 UNAUTHENTICATED` (missing/unknown/reused token, disabled user),
`401 SESSION_EXPIRED` (absolute session lifetime over — sign in again).

### `POST /api/v1/auth/logout` — cookie · since 2.4
Same Origin rule. Deletes the device's session family (other devices stay signed in), clears
the cookie, `204`. Idempotent.

### `GET /api/v1/me` — authenticated · since 2.4
```json
{ "data": { "id": "…", "username": "aziza.k", "role": "STUDENT", "lastLoginAt": "…",
            "profile": { "firstName": "Aziza", "lastName": "K", "publicDisplayName": "Aziza K.",
                         "avatarConfig": {}, "locale": "uz" } } }
```
`profile` is `null` for the admin. Never contains password or session data.

### `PUT /api/v1/me/avatar` — `STUDENT` · since 4.7
Body `{ "theme": "robot" | "coder-boy" | "coder-girl" | "fox" | "cat" | "astronaut" | "dragon" }`
→ `{ data: Me }` (same shape as `GET /me`). Sets `avatarConfig` to `{ theme }`. The avatar theme
is the only profile field a student may change (P4-6); any other body field → `400
VALIDATION_ERROR`, nothing saved. Admin → `403 FORBIDDEN`.

### `PUT /api/v1/me/locale` — `STUDENT` · since 11.2
Body `{ "locale": "en" | "uz" | "ru" }` → `{ data: Me }`; `profile.locale` now holds the choice.
Sets the student's interface language (P11-3); the server stays language-neutral and the frontend
translates by error/achievement/mission/level `code`. Any other value or extra field → `400
VALIDATION_ERROR`, nothing saved. Admin → `403`, anonymous → `401`. Shares the 20/min `profile`
rate-limit budget with the avatar route. The admin chooses a student's initial language when creating
the account (`locale`, default `uz`) and can change it later.

### Admin — students · `SUPER_ADMIN` only · since 3.2

Only accounts with role `STUDENT` are reachable; the admin's own id returns `404`. Responses
never contain password hashes, sessions or tokens. Every change is audited (field names only).

`StudentSummary`: `{ id, username, firstName, lastName, publicDisplayName, avatarTheme,
isActive, lastLoginAt, createdAt }` · `StudentDetail` adds `{ birthYear, locale, updatedAt }`.

| Method & path | Body / query | Result |
|---|---|---|
| `GET /admin/students` | `page`, `pageSize` (≤100), `search` (username, first/last/display name; `%` `_` literal), `status` = `all`\|`active`\|`inactive`, `sort` = `createdAt:desc` (default)\|`createdAt:asc`\|`lastName:asc`\|`username:asc`\|`lastLoginAt:desc` | `{ data: StudentSummary[], meta }` |
| `GET /admin/students/:id` | — | `{ data: StudentDetail }` |
| `POST /admin/students` | `username`, `firstName`, `lastName`, optional `publicDisplayName` (default "First L.", numbered if taken), `birthYear` (2000–now), `locale` (`uz`\|`ru`\|`en`, default `uz`), `password` | `201 { data: { student, temporaryPassword } }` |
| `PATCH /admin/students/:id` | any of `username`, `firstName`, `lastName`, `publicDisplayName`, `birthYear` (`null` clears), `locale` | `{ data: StudentDetail }` |
| `POST /admin/students/:id/deactivate` | — | `{ data: StudentDetail }`; deletes all sessions (signed out at once); idempotent |
| `POST /admin/students/:id/activate` | — | `{ data: StudentDetail }`; idempotent |
| `POST /admin/students/:id/reset-password` | optional `password` | `{ data: { temporaryPassword } }`; deletes all sessions |
| `GET /admin/students/:id/progress` | — | `{ data: StudentProgressReport }` (since 4.8); read-only, never audited. Since 5.5 each lesson has `quiz: { attempts, attemptSet, bestScore, lastScore, passed, lastAttemptAt } \| null`; `lastActivityAt` includes quiz attempts. Since 6.7 `xp` = the student's `StudentProgressView` (level, all badges with `earnedAt`, today's missions, recent XP) |

`StudentProgressReport` = `{ stats, lastActivityAt, courses }`: `stats` as in `DashboardView`;
`lastActivityAt` = latest lesson-progress change or `null`; `courses` = every published course
in catalogue order `{ id, slug, title, lessonCount, completedLessons, started, completed,
locked, lessons: [{ id, title, moduleTitle, state, timeSpentSeconds, startedAt, videoWatchedAt,
completedAt, updatedAt }] }` with the same lock rules the student sees. Quiz results join in
Phase 5.

Passwords (P3-3): omit `password` and the server generates a child-friendly one
(`word-word-123`), returned **once** as `temporaryPassword`; an admin-typed password must meet
the student policy and is never echoed (`temporaryPassword: null`). Responses that can carry a
password send `Cache-Control: no-store`. Role, active state and password cannot be changed via
`PATCH` (unknown fields → `400`).

Errors: `400 VALIDATION_ERROR` (per-field details, incl. `password` policy issues) ·
`404 NOT_FOUND` · `409 USERNAME_TAKEN` (unique across all accounts, case-insensitive) ·
`409 DISPLAY_NAME_TAKEN` · `409 CONFLICT` (concurrent change).

Audit actions: `STUDENT_CREATED` / `STUDENT_PASSWORD_RESET` (`metadata.passwordGenerated`),
`STUDENT_UPDATED` (`metadata.fields`), `STUDENT_ACTIVATED`, `STUDENT_DEACTIVATED`.

### `GET /api/v1/admin/dashboard` — `SUPER_ADMIN` · since 3.3
```json
{ "data": {
  "students": { "total": 12, "active": 10, "inactive": 2, "signedInLast7Days": 7, "createdLast30Days": 3 },
  "content": { "courses": { "draft": 1, "published": 2, "archived": 0 }, "modules": 4,
               "lessons": { "total": 9, "published": 6 }, "lessonsWithVideo": 8,
               "lessonsWithQuiz": 5, "questions": 40 },
  "recentActivity": [ { "id": "…", "action": "LOGIN_SUCCEEDED", "createdAt": "…",
                        "student": { "id": "…", "publicDisplayName": "Aziza K." } } ],
  "generatedAt": "…" } }
```
Since 5.5 also `learning: { lessonsCompleted, quizAttempts (submitted), quizAttemptsPassed,
averageQuizScore (0–100, one decimal, null without attempts), quizzesLocked }`; since 6.7 plus
`xpAwarded` (ledger sum over all students) and `achievementsEarned`.
Real counts only. `recentActivity`: last 8 of `LOGIN_SUCCEEDED` and `STUDENT_*` audit
entries; students are named by public display name only (`null` = the admin). Failed logins,
IPs and metadata are not included. Learning, quiz and reward statistics arrive with Phases 4–6.

### Admin — content (courses, modules, lessons) · `SUPER_ADMIN` · since 3.5

**Lifecycle** (all three levels): `DRAFT → PUBLISHED → ARCHIVED → PUBLISHED` (restore). Content
never returns to `DRAFT`, so `DRAFT` = never published; only `DRAFT` can be deleted (P3-2),
everything else is archived. Students see a lesson only when the lesson, its module and its
course are all `PUBLISHED` (Phase 4). `publish`/`archive` are idempotent.

**Publish requirements** (`409 PUBLISH_REQUIREMENTS`, one detail per problem): lesson — a video
and a quiz with ≥ 1 question; module — ≥ 1 published lesson; course — ≥ 1 published module with
a published lesson, and every prerequisite published.

| Method & path | Body | Result |
|---|---|---|
| `GET /admin/courses` | — | `{ data: CourseSummary[] }` in catalogue order (`moduleCount`, `lessonCount`) |
| `POST /admin/courses` | `slug` (`a-z0-9` + single `-`, 2–60, unique case-insensitive), `title` (≤120), `description` (≤2000), `level` (`BEGINNER`\|`INTERMEDIATE`\|`ADVANCED`), `track` (optional: `HTML`\|`CSS`\|`JAVASCRIPT`\|`TYPESCRIPT`\|`GIT`\|`GITHUB`\|`COMPUTER_LITERACY`), `coverImageUrl` (https) | `201 { data: CourseDetail }` (DRAFT, last position) |
| `PUT /admin/courses/order` | `ids`: every course exactly once | `{ data: CourseSummary[] }` |
| `GET /admin/courses/:id` | — | `{ data: CourseDetail }`: fields + `prerequisites`, `requiredBy` (`{id, slug, title, status}`), `modules[]` with `lessons[]` outlines (`hasVideo`, `quizQuestionCount` or `null`) |
| `PATCH /admin/courses/:id` | any of `slug`, `title`, `description`, `level`, `track` (`null` clears), `coverImageUrl` (`null` removes) | `{ data: CourseDetail }` |
| `PUT /admin/courses/:id/prerequisites` | `prerequisiteIds` (≤20, unique) — replaces the list | `{ data: CourseDetail }` |
| `POST /admin/courses/:id/publish` · `/archive` | — | `{ data: CourseDetail }` |
| `DELETE /admin/courses/:id` | — | `204`; modules, lessons, video metadata and quizzes go with it |
| `POST /admin/courses/:courseId/modules` | `title`, `description` | `201 { data: ModuleOutline }` (DRAFT, appended) |
| `PUT /admin/courses/:courseId/modules/order` | `ids`: every module of the course once | `{ data: ModuleOutline[] }` |
| `GET` · `PATCH /admin/modules/:id` | `title`, `description` | `{ data: ModuleOutline }` (`lessons[]` included) |
| `POST /admin/modules/:id/publish` · `/archive` · `DELETE /admin/modules/:id` | — | as for courses |
| `POST /admin/modules/:moduleId/lessons` | `title`, `description`, `objectives` (≤10, each 1–200), `estimatedMinutes` (1–600, default 10), `xpReward` (0–1000, default 50) | `201 { data: LessonDetail }` |
| `PUT /admin/modules/:moduleId/lessons/order` | `ids`: every lesson of the module once | `{ data: LessonOutline[] }` |
| `GET` · `PATCH /admin/lessons/:id` | lesson fields as above | `{ data: LessonDetail }`: + `courseId`, `courseTitle`, `moduleTitle`, `video` (`{provider, providerRef, durationSeconds}` or `null`), `quiz` (`{passingScore, attemptsPerSet, questionCount}` or `null`) |
| `POST /admin/lessons/:id/publish` · `/archive` · `DELETE /admin/lessons/:id` | — | as for courses |

**Lesson video** (3.6, P3-1 — free providers only, duration entered by the admin, the server
never calls the provider):

| Method & path | Body | Result |
|---|---|---|
| `POST /admin/videos/preview` | `provider` (`MP4_URL`\|`YOUTUBE`), `url` | `{ data: { provider, providerRef, playback } }` — validates only, saves nothing |
| `PUT /admin/lessons/:id/video` | `provider`, `url`, `durationSeconds` (1–21600), `segmentSeconds` (5–60, default 10), `requiredCoverage` (0.50–1.00, 2 decimals, default 0.90) | `{ data: LessonDetail }` — attaches or replaces (one video per lesson) |
| `DELETE /admin/lessons/:id/video` | — | `204`; `404` when there is none |

`url` accepted: YouTube — `watch?v=`, `youtu.be/`, `embed/`, `shorts/`, `live/` links or a bare
11-character id (channels/playlists rejected); MP4 — `https://…/*.mp4` without credentials
(fragment dropped). `LessonDetail.video` = `{ provider, providerRef, durationSeconds,
segmentSeconds, requiredCoverage, playback: { kind: 'embed'|'file', src }, updatedAt }`; YouTube
plays via `https://www.youtube-nocookie.com/embed/{id}?rel=0&enablejsapi=1`. A **published** lesson's
video cannot be changed or removed (`409 LESSON_PUBLISHED`: archive, change, publish again).
Audit: `VIDEO_ATTACHED` / `VIDEO_REPLACED` (`metadata.provider`), `VIDEO_REMOVED`.

`status`, `sortOrder` and parent ids are not accepted by `PATCH` (unknown fields → `400`).
Moving a lesson to another module is not supported yet.

Errors: `400 VALIDATION_ERROR` · `404 NOT_FOUND` · `409 SLUG_TAKEN` · `409 PUBLISH_REQUIREMENTS` ·
`409 INVALID_STATUS` (archiving a draft) · `409 NOT_DRAFT` (deleting published/archived content) ·
`409 REQUIRED_BY` (deleting a course others require) · `409 REQUIRED_BY_PUBLISHED` (archiving a
course published courses require) · `409 PREREQUISITE_CYCLE` · `409 ORDER_MISMATCH` (stale or
incomplete `ids`) · `409 CONFLICT` (concurrent change).

Audit: `CONTENT_CREATED`, `CONTENT_UPDATED` (`metadata.fields`), `CONTENT_PUBLISHED`,
`CONTENT_ARCHIVED`, `CONTENT_DELETED` (`metadata.title`), `CONTENT_REORDERED`,
`COURSE_PREREQUISITES_CHANGED`; `entityType` = `Course` \| `Module` \| `Lesson`.

### Admin — quizzes · `SUPER_ADMIN` · since 3.8

Authoring only: grading, attempts and the rewatch rule are the quiz engine (Phase 5). Admin
responses include `isCorrect`; the student API must never send it before submission.
Since 5.5 `AdminQuiz` has `attemptCount`; while it is > 0, adding, replacing, deleting or
reordering questions and deleting the quiz return `409 QUIZ_IN_USE` (P5-7). Settings stay
editable and apply to new attempts only.

| Route | Body | Response |
|---|---|---|
| `GET /admin/lessons/:lessonId/quiz` | — | `{ data: AdminQuiz }`; `404` "This lesson has no quiz yet." / "Lesson not found." |
| `PUT /admin/lessons/:lessonId/quiz` | `passingScore` (1–100), `attemptsPerSet` (1–10), `shuffleQuestions` — all optional | `{ data: AdminQuiz }` — creates with defaults 80 % / 3 attempts, or changes settings |
| `DELETE /admin/lessons/:lessonId/quiz` | — | `204` — quiz and all its questions |
| `POST /admin/lessons/:lessonId/quiz/questions` | `QuestionInput` | `201 { data: AdminQuiz }` — appended; creates the quiz if missing |
| `PUT /admin/lessons/:lessonId/quiz/questions/order` | `ids` (every question once) | `{ data: AdminQuiz }` |
| `PUT /admin/questions/:id` | `QuestionInput` | `{ data: AdminQuiz }` — replaces the question and all its options |
| `DELETE /admin/questions/:id` | — | `{ data: AdminQuiz }` |

`AdminQuiz` = `{ lessonId, lessonStatus, passingScore, attemptsPerSet, shuffleQuestions,
totalPoints, updatedAt, questions: [{ id, type, prompt, codeSnippet, codeLanguage, imageUrl,
imageAlt, explanation, points, sortOrder, options: [{ id, text, isCorrect }] }] }`.

`QuestionInput` = `type` (`SINGLE_CHOICE` \| `MULTIPLE_CHOICE` \| `TRUE_FALSE` \| `CODE_READING` \|
`OUTPUT_PREDICTION` \| `LOGIC`), `prompt` (1–2000), `codeSnippet` (≤4000, indentation kept),
`codeLanguage` (`html` \| `css` \| `javascript` \| `typescript`), `imageUrl` (https, ≤500, P3-5),
`imageAlt` (≤200), `explanation` (≤2000, shown after submission), `points` (1–10, default 1),
`options` (2–6 × `{ text (1–500), isCorrect }`). Empty optional text = none.

Per-type rules (`400 VALIDATION_ERROR`, all problems at once): one correct option for every
type except `MULTIPLE_CHOICE` (at least one) · `TRUE_FALSE` has exactly two options ·
`CODE_READING` / `OUTPUT_PREDICTION` need `codeSnippet` · `codeLanguage` only with code ·
an image needs `imageAlt` (and alt text needs an image) · option texts must differ (case
ignored). "Image-supported" is any type with an image. At most 50 questions (`409 QUIZ_FULL`).

While the lesson is **published** every change is refused (`409 LESSON_PUBLISHED`; a settings
call that changes nothing still answers `200`). Quiz, video and publish lock the lesson row,
so publishing cannot race a question being removed. Audit (`entityType` `Lesson`):
`QUIZ_CREATED`, `QUIZ_UPDATED` (`metadata.fields`), `QUIZ_DELETED`, `QUESTION_CREATED`,
`QUESTION_UPDATED`, `QUESTION_DELETED` (`metadata.questionId`), `QUESTIONS_REORDERED`.

### Admin — ranking settings · `SUPER_ADMIN` · since 7.4

| Route | Body | Response |
|---|---|---|
| `GET /admin/ranking-settings` | — | `{ data: RankingSettings & { updatedAt } }` |
| `PUT /admin/ranking-settings` | all 13 fields (integers): `weightQuality, weightProgress, weightConsistency, weightAchievements` (0–100, sum 100), `courseWeightQuality, courseWeightProgress, courseWeightConsistency` (0–100, sum 100), `weeklyLessonTarget` (1–100), `monthlyLessonTarget` (1–400), `factorFirstAttempt ≥ factorSecondAttempt ≥ factorLaterAttempt ≥ factorAfterRewatch` (1–100) | `200 { data }`; `400 VALIDATION_ERROR` with `details` for `weights`, `courseWeights`, `factors` (all at once) or field ranges; unknown fields rejected |

A change writes `RANKING_SETTINGS_UPDATED` (metadata: `{ changes: { field: { from, to } } }`;
no row when nothing changed) and clears the leaderboard cache, so boards use it at once.

### Admin — analytics · `SUPER_ADMIN` · since 9.1

`GET /admin/analytics` — read-only, no parameters, computed from the existing tables (no new
data) and cached for 60 s. Students appear by public display name only.

```json
{ "data": {
  "windowDays": 30,
  "activity": [ { "day": "2026-12-17", "activeStudents": 2, "lessonsCompleted": 0, "quizAttempts": 2 } ],
  "courses": [ { "id": "…", "slug": "html", "title": "HTML", "students": { "started": 2, "completed": 0 },
                 "lessons": [ { "id": "…", "title": "Headings", "started": 2, "completed": 1,
                                "quizAttempts": 4, "averageScore": 62.5, "lockedNow": 1 } ] } ],
  "hardQuestions": [ { "questionId": "…", "lessonTitle": "Headings", "prompt": "Is h1 a heading?", "answers": 4, "wrongPercent": 50 } ],
  "games": { "studentsPlaying": 2,
             "levels": [ { "code": "maze-01", "number": 1, "title": "First steps", "solved": 2, "averageStars": 2 } ] },
  "inactive": { "thresholdDays": 14, "total": 2,
                "students": [ { "id": "…", "publicDisplayName": "Dilya S.", "lastActivityAt": null } ] },
  "generatedAt": "…" } }
```
- `activity`: the last 30 Asia/Tashkent days, oldest first, one point per day. A student is
  active on a day when they completed a lesson, submitted a quiz attempt or finished a video
  cycle; each counts once per day.
- `courses`: published courses, their published modules' published lessons. `started` = students
  with a progress row; course `completed` = `COURSE` XP rows; `averageScore` over submitted
  attempts only (one decimal, `null` without attempts); `lockedNow` = students waiting for a rewatch.
- `hardQuestions`: up to 10 questions with ≥ 3 graded answers and ≥ 1 wrong, highest wrong share
  first (prompt cut at 140 characters).
- `games.levels`: all 12 Robo Maze levels with the number of students who solved them and the
  mean best stars.
- `inactive`: active student accounts older than 14 days whose last login and last learning
  activity are both ≥ 14 days ago (or absent); the 20 longest idle, oldest first. Deactivated
  and brand-new accounts are not listed.

### Admin — audit log · `SUPER_ADMIN` · since 3.10

Read-only; nothing in the API edits or deletes audit entries.

| Route | Query / body | Response |
|---|---|---|
| `GET /admin/audit-logs` | `page` (≥1), `pageSize` (1–100, default 50), `action` (e.g. `STUDENT_CREATED`), `entityType` (e.g. `Course`), `entityId`, `actorId` (UUID), `from`, `to` (`yyyy-mm-dd` or ISO time, UTC, inclusive; `to` as a date covers the whole day) | `{ data: AuditLogEntry[], meta: { page, pageSize, total } }`, newest first |
| `GET /admin/audit-logs/filters` | — | `{ data: { actions: string[], entityTypes: string[] } }` — values that occur |

`AuditLogEntry` = `{ id, action, entityType, entityId, entityLabel, actor: { id, username, role } | null,
ip, metadata, createdAt }`. `entityLabel` is the username / course / module / lesson title when the
item still exists, else `null`. Metadata never holds passwords, tokens or hashes (AuditService
contract). Errors: `400 VALIDATION_ERROR` (unknown filter, bad UUID, impossible date such as
`2026-02-31`, `to` before `from`).

### Student — learning · `STUDENT` · since 4.2

Only PUBLISHED content at every level (course, module, lesson). Responses never contain quiz
questions, correct answers or video `providerRef` (only the playback URL). GET requests never
write progress.

| Route | Response |
|---|---|
| `GET /courses` | `{ data: CourseCard[] }` — catalogue order |
| `GET /courses/:slug` | `{ data: CourseView }` — slug case-insensitive; 404 if unknown or not published |
| `GET /lessons/:id` | `{ data: LessonView }` — 404 if it or its module/course is not published; `403 LESSON_LOCKED` while locked |

`CourseCard` = `{ id, slug, title, description, level, coverImageUrl, moduleCount, lessonCount,
estimatedMinutes, completedLessons, started, completed, locked, prerequisites: [{ id, slug, title,
completed }] }` (only published prerequisites count, P4-4). `CourseView` = card + `modules: [{ id,
title, description, lessons: [{ id, title, estimatedMinutes, state }] }]` (modules without
published lessons are left out) + `nextLessonId`. `LessonView` = `{ id, title, description,
objectives, estimatedMinutes, state, course: { id, slug, title }, module: { id, title }, video:
{ provider, playback: { kind: 'file'|'embed', src }, durationSeconds, segmentSeconds,
requiredCoverage } | null, quiz: { questionCount, passingScore, attemptsPerSet } | null, previous,
next }` (neighbours: `{ id, title, state }`).

Lesson `state`: `LOCKED | AVAILABLE | VIDEO_IN_PROGRESS | VIDEO_WATCHED | QUIZ_LOCKED | COMPLETED`.
Rules (P4-3/P4-4): a lesson opens only when every earlier lesson of the course (module order,
then lesson order) is COMPLETED; nothing opens while a published prerequisite course is not
completed; completed lessons stay COMPLETED. A course is completed when all its published
lessons are. `LESSON_LOCKED` details name what to complete first, e.g.
`{ field: 'lesson', issue: 'complete "Loops" first' }` or `{ field: 'course', issue: 'complete
"HTML Basics" first' }`.

### Student — video progress · `STUDENT` · since 4.3

| Route | Body | Response |
|---|---|---|
| `GET /lessons/:id/video/progress` | — | `{ data: VideoProgress }`; never writes |
| `POST /lessons/:id/video/heartbeat` | `{ position }` (seconds, 0–21600, fractions allowed; clamped to the video) | `200 { data: VideoProgress }` |

`VideoProgress` = `{ cycle, segmentCount, coveredSegments, requiredSegments, coverage (0–1),
watched, resumeAt, lessonState }`. Same access rules as `GET /lessons/:id` (404, `403
LESSON_LOCKED`); `404 NOT_FOUND` "This lesson has no video." The first heartbeat creates the
`LessonProgress` row (`VIDEO_IN_PROGRESS`). Credit rules (P4-2, `learning/watch-rules.ts`): the
player sends a heartbeat every ~10 s and on pause/seek/end; heartbeats < 5 s after the previous
counted one only move the resume point; a heartbeat credits the segments between the previous
and current position only if `0 < Δposition ≤ 2 × Δtime + 3 s` and `Δtime ≤ 40 s`. Reaching
`requiredSegments` (= ⌈requiredCoverage × segmentCount⌉) marks the cycle watched and moves
the lesson VIDEO_IN_PROGRESS → VIDEO_WATCHED. It never completes the lesson (Phase 5 quiz).
`resumeAt` is 0 when the last position is within 5 s of the end.

Admin side effect: `DELETE /admin/lessons/:id/video` returns `409 VIDEO_IN_USE` once any
student has a watch cycle for it (replace it instead).

### Student — XP, achievements, missions · `STUDENT` · since 6.4

| Route | Response |
|---|---|
| `GET /me/progress` | `{ data: StudentProgressView }`; never writes |
| `GET /me/activity` | `{ data: { days: { date, xp, events }[84], currentStreak, longestStreak } }` — XP per Asia/Tashkent day for the last 12 weeks (oldest first, zero-filled) from the student's own XP ledger rows; `currentStreak` keeps yesterday's run alive until the day ends; STUDENT only, never writes, no account data |

`StudentProgressView` = `{ level: { level, totalXp, levelStartXp, nextLevelXp | null, progress
(0–1) }, achievements: [{ code, title, description, icon (Lucide name), tier (BRONZE | SILVER |
GOLD), xp, earnedAt | null }] (all 8, earned or not), missions: { day (Asia/Tashkent
YYYY-MM-DD), items: [{ code, title, icon, xp, completed }] }, recentXp: [{ source, sourceId,
amount, createdAt }] (latest 10) }`.

Rewards are paid by the events themselves, in their own transaction, and returned as a
`RewardSummary` = `{ xpAwarded, items: [{ source, amount }], levelBefore, level, achievements:
[{ code, title, description, icon, tier, xp }], missions: [{ code, title }] }`:
- `POST /attempts/:id/submit` → `rewards` (always on submit): TAKE_QUIZ mission; on a pass also
  lesson / first-try / module / course XP and the COMPLETE_LESSON mission; achievements.
- `POST /lessons/:id/video/heartbeat` → `rewards` only on the heartbeat that finishes a watch
  cycle (first watch or rewatch): WATCH_VIDEO mission and achievements; otherwise `null`.
Each mission pays once per Tashkent day; each achievement once; XP is never paid twice.

### Student — leaderboard · `STUDENT` · since 7.3

| Route | Response |
|---|---|
| `GET /leaderboard?period=WEEK\|MONTH\|ALL_TIME&course=<slug>&limit=1–100` | `{ data: LeaderboardView }`; defaults `WEEK`, 50; `course` = that published course's board (404 otherwise); never writes |

`LeaderboardView` = `{ board (WEEK | MONTH | ALL_TIME | COURSE), course: { slug, title } | null,
from (period start, Tashkent midnight; null for all time / course), totalRanked, entries: [row],
you: { eligible, row | null, breakdown: { quality, progress, consistency, achievements | null,
lessons, weights } | null, nextAbove: { rank, gap } | null }, generatedAt }`.
A **row** has only `rank, publicDisplayName, avatarTheme, level, xp, badges, score, isYou` — no
ids, usernames or account data (P7-4, spec §17.8). Ranked: active students with ≥ 1 lesson
passed in the period (published content only); Learning Score and ties per P7-1…P7-3
(docs/ARCHITECTURE.md §10). Boards are cached 60 s.

### Student — coding games · `STUDENT` · since 8.3

| Route | Response |
|---|---|
| `GET /games/maze/levels` | `{ data: { levels: [LevelView], completed, total } }` |
| `GET /games/maze/levels/:code` | `{ data: LevelView }`; `403 LEVEL_LOCKED` until the previous level is solved; 404 unknown code |
| `POST /games/maze/levels/:code/runs` | body `{ program: Instr[] }` → `200 { data: RunView }`; `400 VALIDATION_ERROR` (details: each problem of the program), `403 LEVEL_LOCKED` |

`LevelView` = `{ code, number, title, concept (sequence | loops | conditions), grid (rows of
'#', '.', 'S', 'G'), startDir, blocks (allowed: move, turn, repeat, while, if), optimalBlocks,
goal, state (LOCKED | OPEN | COMPLETED), stars | null, bestBlocks | null }`.
`Instr` = `{op:'move'}` · `{op:'turnLeft'}` · `{op:'turnRight'}` · `{op:'repeat', times 1–10,
body}` · `{op:'whileNotGoal', body}` · `{op:'if', cond wallAhead|pathAhead|pathLeft|pathRight,
then, else?}` — at most 50 blocks, nesting 5, only the level's blocks, no other fields.
`RunView` = `{ outcome (goal | crash | stopped | limit), steps, blocks, stars | null,
firstCompletion, best: { stars, bestBlocks } | null, rewards (RewardSummary) | null,
nextLevel | null }`. The server replays the program with the shared engine (P8-2); only `goal`
is recorded (best block count and stars kept) and the first completion pays 15 XP once; badges
"First program" and "Maze master". Failed runs write nothing.

### Student — dashboard · `STUDENT` · since 4.6

| Route | Response |
|---|---|
| `GET /me/dashboard` | `{ data: DashboardView }`; never writes |

`DashboardView` = `{ continueLearning, stats }` — only facts the server records (P4-7; no XP,
streak, missions or ranks yet).
- `continueLearning` = `{ course: { slug, title }, module: { title }, lesson: { id, title,
  estimatedMinutes, state }, lessonNumber, lessonsInCourse, lessonsCompleted, courseStarted }`
  or `null` when nothing open is left. The course is the open (not locked, not completed) one
  the student touched most recently, else the first open course in catalogue order; the lesson
  is its first lesson that is neither COMPLETED nor LOCKED.
- `stats` = `{ lessonsCompleted, videosWatched, watchMinutes, coursesStarted, coursesCompleted,
  quizAttempts, quizzesPassed, averageQuizScore }` over published lessons/courses only;
  `watchMinutes` = video time credited by heartbeats (whole minutes), not wall-clock time.
  Since 5.7: `quizAttempts` = submitted attempts, `quizzesPassed` = lessons whose quiz was
  passed, `averageQuizScore` = mean `scorePercent` (one decimal, null without attempts). The
  admin progress report (`GET /admin/students/:id/progress`) uses the same `stats`.

### Student — quiz attempts · `STUDENT` · since 5.3

Every route first checks the lesson like `GET /lessons/:id` (404 unpublished, `403
LESSON_LOCKED`); a lesson without a quiz → 404. Grading, attempt limits, locking and lesson
completion happen only here (P5-2…P5-6). Writes hold the student's `LessonProgress` row lock,
so parallel starts / submits never duplicate (P5-8).

| Route | Response |
|---|---|
| `GET /lessons/:id/quiz` | `{ data: QuizStateView }`; never writes |
| `POST /lessons/:id/quiz/attempts` | **201** `{ data: OpenAttemptView, meta: { resumed: false } }` — a new attempt starts and counts; **200** `{ …, meta: { resumed: true } }` — the open attempt is returned unchanged. `409 VIDEO_NOT_WATCHED` · `409 QUIZ_LOCKED` · `409 QUIZ_PASSED` · `409 QUIZ_EMPTY` |
| `GET /attempts/:id` | `{ data: OpenAttemptView \| AttemptResultView }` — own attempts only (others → 404) |
| `POST /attempts/:id/submit` | body `{ answers: [{ questionId, optionIds[] }] }` (every question once, 1–6 options each, unknown fields rejected) → 200 `{ data: AttemptResultView }`. `400 VALIDATION_ERROR` (missing / repeated / unknown question, option of another question, several options on a single-answer question — the attempt stays OPEN) · `409 ATTEMPT_SUBMITTED` · `409 QUIZ_CHANGED` (quiz edited under an open attempt; prevented from 5.5) |

- `QuizStateView` = `{ lessonState, questionCount, passingScore, attemptsPerSet, attemptSet,
  attemptsUsed, attemptsLeft, canStart, blockedReason (VIDEO_NOT_WATCHED | QUIZ_LOCKED |
  QUIZ_PASSED | QUIZ_EMPTY | null), openAttemptId, lastAttempt { id, attemptSet,
  attemptNumber, scorePercent, passed, submittedAt } | null, passedAttemptId }`.
- `OpenAttemptView` = `{ id, lessonId, status: 'OPEN', attemptSet, attemptNumber,
  attemptsPerSet, passingScore, startedAt, questions: [{ id, type, multiple, prompt,
  codeSnippet, codeLanguage, imageUrl, imageAlt, points, options: [{ id, text }] }] }` —
  in the attempt's stored order (shuffled per attempt if the quiz says so; true/false options
  never). **No correctness data and no explanations.**
- `AttemptResultView` = attempt fields + `{ status: 'SUBMITTED', submittedAt, pointsEarned,
  pointsTotal, scorePercent (floored), passed, lessonState, attemptsLeft, questions: [ question
  + { selectedOptionIds, answeredCorrectly, pointsAwarded } ] }`. P5-4: only a **passed**
  attempt adds `options[].correct` and `explanation`; a failed one shows only which questions
  were wrong.
- Since 6.3 `AttemptResultView.rewards` = `{ xpAwarded, items: [{ source (LESSON |
  QUIZ_FIRST_TRY | MODULE | COURSE), amount }], levelBefore, level: { level, totalXp,
  levelStartXp, nextLevelXp, progress } }` on the submit response of a passing attempt
  (P6-2: lesson `xpReward`, +20 first try, +100 module, +300 course — each paid once); `null`
  for a failed attempt and whenever an attempt is re-read with `GET /attempts/:id`.
- Rules: pass ⇔ `pointsEarned × 100 ≥ passingScore × pointsTotal` (settings copied when the
  attempt starts); all-or-nothing per question. A pass sets the lesson COMPLETED (next lesson
  opens). The last failure of a set sets `QUIZ_LOCKED` and `attemptSet + 1`; the video progress
  then reports watch `cycle` = the new set from 0 %, and reaching the required coverage again
  (heartbeats, same rules as the first watch) sets `VIDEO_WATCHED` — a new set of attempts,
  numbered from 1 (since 5.4). If the admin lowers `attemptsPerSet` below what the set already used,
  the next start locks the quiz.

Planned groups: none for Phase 8 — `coding-games` shipped as `/games/maze/*` (see above).
