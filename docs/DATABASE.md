# Database Model

Status: **Phase 1 proposal — needs Product Owner approval before the first migration (Phase 2).**
PostgreSQL 17+, Prisma 7.x, all changes via Prisma migrations. IDs are UUID v7 (time-ordered,
index-friendly). All tables have `createdAt`; mutable tables have `updatedAt`.

Tables are introduced in the phase that needs them, not all at once.

## Entity overview

```
User 1─1 StudentProfile
User 1─n Session
User 1─n AuditLog (as actor)

Course n─n Course (CoursePrerequisite)
Course 1─n Module 1─n Lesson 1─1 Video
Lesson 1─1 Quiz 1─n Question 1─n AnswerOption

Student ─ LessonProgress ─ Lesson
Student ─ VideoWatchCycle ─ Video
Student ─ QuizAttempt ─ Quiz ; QuizAttempt 1─n QuizAnswer
Student ─ XpTransaction
Student ─ StudentAchievement ─ Achievement
Student ─ StudentReward ─ Reward
Student ─ CodingGameAttempt ─ CodingGameLevel ─ CodingGame
```

## Phase 2 — identity

**User** — `id, username (unique, citext), passwordHash, role (SUPER_ADMIN|STUDENT),
isActive, lastLoginAt`. Partial unique index guaranteeing a single `SUPER_ADMIN`.

**StudentProfile** — `userId (PK/FK), firstName, lastName, publicDisplayName (unique),
birthYear?, avatarConfig (jsonb), locale (en|uz|ru)`. No email/phone required. Private fields
are never selected by public queries.

**Session** — `id, userId, refreshTokenHash (unique), familyId, expiresAt, revokedAt,
userAgent, ip`. Index `(userId)`.

**AuditLog** — `id, actorId, action, entityType, entityId, metadata (jsonb), ip, createdAt`.
Append-only. Index `(entityType, entityId)`, `(createdAt)`.

## Phase 3 — content

**Course** — `id, slug (unique), title, description, level, coverImage, status
(DRAFT|PUBLISHED|ARCHIVED), sortOrder`.
**CoursePrerequisite** — `courseId, prerequisiteId` (PK both; check `courseId <> prerequisiteId`).
**Module** — `id, courseId, title, description, sortOrder, status`. Unique `(courseId, sortOrder)`
deferrable for reordering.
**Lesson** — `id, moduleId, title, description, objectives (text[]), estimatedMinutes,
sortOrder, status, xpReward`.
**Video** — `id, lessonId (unique), provider, providerRef, durationSeconds, segmentSeconds
(default 10), requiredCoverage (default 0.90)`.
**Quiz** — `id, lessonId (unique), passingScore (default 80), attemptsPerSet (default 3),
shuffleQuestions, xpReward`.
**Question** — `id, quizId, type (SINGLE|MULTIPLE|TRUE_FALSE|CODE_READING|OUTPUT|LOGIC),
prompt, codeSnippet?, imageUrl?, explanation?, points (default 1), sortOrder`.
**AnswerOption** — `id, questionId, text, isCorrect, sortOrder`. `isCorrect` never leaves the
server before submission.

Content translations (uz/ru) **[decision, later]**: either `*_Translation` tables keyed by
locale or jsonb localized fields. Recommendation: translation tables.

## Phase 4–5 — progress & assessment

**VideoWatchCycle** — `id, studentId, videoId, cycle (int), segmentsBitmap (bytea),
coveredSegments, lastPositionSeconds, completedAt?, lastHeartbeatAt`. Unique
`(studentId, videoId, cycle)`. Cycle 1 = first watch; each rewatch requirement opens the next.

**LessonProgress** — `studentId, lessonId (PK), status (NOT_STARTED|VIDEO_IN_PROGRESS|
VIDEO_WATCHED|QUIZ_LOCKED|COMPLETED), currentAttemptSet, completedAt?, timeSpentSeconds`.
Only services may write `COMPLETED`, and only after a passing attempt exists.

**QuizAttempt** — `id, studentId, quizId, attemptSet, attemptNumber, startedAt, submittedAt?,
scorePercent?, passed?`. Unique `(studentId, quizId, attemptSet, attemptNumber)`; check
`attemptNumber BETWEEN 1 AND attemptsPerSet` enforced in service + DB check on ≥1.
**QuizAnswer** — `attemptId, questionId (PK), selectedOptionIds (uuid[]), isCorrect`.

Rule: a new attempt set (`attemptSet + 1`) can be opened only if the previous set has
`attemptsPerSet` failed attempts **and** `VideoWatchCycle(cycle = attemptSet + 1).completedAt`
is set.

## Phase 6 — gamification

**XpTransaction** — `id, studentId, amount, sourceType (LESSON|QUIZ|MODULE|COURSE|GAME|
MISSION|ACHIEVEMENT|ADMIN), sourceId, createdAt`. **Unique `(studentId, sourceType, sourceId)`**
→ the same event can never award XP twice. Total XP = `SUM(amount)` (cached on
StudentProfile as `totalXp`, updated in the same transaction).
**Level** — `level (PK), xpRequired (unique)`.
**Achievement** — `id, code (unique), title, description, icon, criteria (jsonb), xpReward,
tier (BRONZE|SILVER|GOLD)`.
**StudentAchievement** — `studentId, achievementId (PK), earnedAt`.
**Reward** — `id, code, type (BADGE|MEDAL|TROPHY|CARD|DECORATION|ACCESSORY), unlockRule (jsonb)`.
**StudentReward** — `studentId, rewardId (PK), earnedAt, equipped`.
**DailyMission / StudentMission** — defined in Phase 6.

## Phase 7–8

**LeaderboardSnapshot** — `period (WEEK|MONTH|ALL), periodStart, scope (GLOBAL|COURSE),
courseId?, studentId, rank, score, computedAt`. Justified as a cache: ranking is expensive and
must be stable within a period.
**CodingGame / CodingGameLevel / CodingGameAttempt** — defined in Phase 8.

## Integrity principles

- Foreign keys everywhere, `ON DELETE RESTRICT` for learning history (archive instead of delete).
- Business rules enforced in services inside transactions; DB constraints as last line of defence.
- No derived values stored except justified caches (`totalXp`, leaderboard snapshots).
- Indexes on every FK and on frequent filters (`status`, `studentId + createdAt`).
