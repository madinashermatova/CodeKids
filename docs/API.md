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
Real counts only. `recentActivity`: last 8 of `LOGIN_SUCCEEDED` and `STUDENT_*` audit
entries; students are named by public display name only (`null` = the admin). Failed logins,
IPs and metadata are not included. Learning, quiz and reward statistics arrive with Phases 4–6.

Planned groups: `admin/courses`,
`admin/quizzes`, `courses`, `lessons`, `me/progress`, `video-progress`, `attempts`,
`leaderboard`, `me/rewards`, `coding-games`.
