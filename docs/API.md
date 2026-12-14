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

Planned groups: `admin/students`, `admin/courses`,
`admin/quizzes`, `courses`, `lessons`, `me/progress`, `video-progress`, `attempts`,
`leaderboard`, `me/rewards`, `coding-games`.
