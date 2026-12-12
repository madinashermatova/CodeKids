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
| 401 | `UNAUTHENTICATED`, `SESSION_EXPIRED` |
| 403 | `FORBIDDEN`, `ACCOUNT_DISABLED` |
| 404 | `NOT_FOUND` |
| 409 | `CONFLICT`, `ATTEMPT_ALREADY_SUBMITTED`, `QUIZ_LOCKED`, `VIDEO_NOT_WATCHED` |
| 429 | `RATE_LIMITED` |
| 500 | `INTERNAL_ERROR` (no stack traces or SQL in responses) |

`code` values are stable and used by the frontend for translated messages.

## Endpoints

_None implemented yet._ Planned groups: `auth`, `admin/students`, `admin/courses`,
`admin/quizzes`, `courses`, `lessons`, `me/progress`, `video-progress`, `attempts`,
`leaderboard`, `me/rewards`, `coding-games`.
