# CodeKids Academy — Product Specification

> Source: Product Owner master specification (received 2026-12-12). This file is the
> canonical product-requirements reference. Update it only when the Product Owner changes
> a requirement, and log the change in `docs/CHANGELOG.md`.

## 1. Product vision

A premium, gamified programming-education platform for school-age children and teenagers.
Learning should feel like progressing through an adventure game, while looking professional
enough for parents and institutions.

Combines: professional SaaS dashboard design · child-friendly visual language · gamification
and rewards · interactive programming challenges · video lessons · competitive leaderboards ·
personal progress · achievement-based motivation.

- Working name: **CodeKids Academy**
- Primary language: **English**; architecture must be ready for **Uzbek** and **Russian** (i18n).
- Educational focus: **programming only**.

## 2. Roles and accounts

### SUPER ADMIN (exactly one, the project owner)
Admin dashboard · create/edit students · activate/deactivate accounts · reset student
passwords · manage courses, modules, lessons · attach videos · create tests and questions ·
configure passing requirements · monitor progress, results, statistics · manage rewards and
achievements · monitor leaderboard · platform-wide analytics.

No admin registration, no public admin access. Admin routes, APIs and data protected
**server-side**.

### STUDENT
Log in with admin-issued credentials · personal dashboard · browse courses · watch videos ·
complete mandatory tests · track progress · play coding games · earn XP and virtual rewards ·
view achievements · customise avatar/profile where permitted · view leaderboard · view own stats.

Never access admin functionality or another student's private data.

### Account rules
- **No public registration.** Admin creates students and hands out credentials.
- Secure login, password hashing, admin password reset, activation/deactivation, session
  management, access control.
- Never expose plain-text passwords; never return password hashes to the frontend.

## 3. Educational structure

`Course → Module → Lesson → Video → Quiz → Result`

### Courses (initial)
HTML · CSS · JavaScript · Angular · React · **Complete Frontend Development Path** (structured
journey linking foundations with practical projects).
- Support **prerequisites / course dependencies**.
- Admin can add courses and modules without architecture changes.

### Lessons
Title · description · video · estimated duration · learning objectives · mandatory test ·
completion status · student progress.
Opening a lesson must **not** complete it — completion depends on learning + assessment rules.

### Video lessons
- Responsive player; save viewing progress; resume from last position.
- Track whether the required video was watched; prevent accidental completion.
- **Server-validated** progress (reaching the final timestamp is not proof of watching).
- Video files are **not** stored in PostgreSQL. Store metadata + provider references only.
- Provider must be **configurable**. Do **not** integrate a paid provider (e.g. Cloudflare
  Stream) without Product Owner approval.

## 4. Quiz and assessment engine

Every video lesson is followed by a mandatory test.

### Passing rules (defaults, admin-configurable later)
- Passing score: **80%**.
- **3 attempts** per attempt set.
- After 3 failed attempts: test **locks** → student must **rewatch** the video → server
  verifies the rewatch condition → a new set of 3 attempts unlocks → repeat until passed.

### Question types
Single-choice · multiple-choice · true/false · code-reading · output prediction ·
programming logic · image-supported.

### Quiz UI shows
Question progress · current attempt number · remaining attempts · selected answers ·
final score · correct/incorrect feedback · explanations.

### Integrity (backend-enforced)
Attempt limits · passing score · answer validation · rewatch requirement · lesson completion ·
XP allocation. Never trust frontend calculations. Do not expose correct answers before
submission. Use DB transactions to prevent duplicate attempts or duplicate XP.

## 5. Gamification

- **XP** for meaningful activity: lesson completion, quiz pass, module completion, coding
  challenge, daily tasks, milestones. No unlimited XP for repeated actions; duplicate rewards
  prevented on the backend.
- **Levels**: start at Level 1; XP-driven; dashboard shows level and progress to next;
  thresholds configurable; rewards unlock with levels.
- **Virtual rewards only** (no physical prizes, no payments): badges, medals, trophies,
  level rewards, special achievement cards, profile decorations, avatar accessories. All earned
  rewards visible on the student's profile.
- **Avatars**: friendly 3D robot, programmer boy, programmer girl, fox, cat, astronaut,
  dragon. Unlockable accessories/clothes/decorations. **Original assets only** — no
  copyrighted characters or copied mascots.

## 6. Leaderboard

Visible to all students. Categories: overall · weekly · monthly · per-course.
Shows: rank · avatar · public display name · level · XP · achievement indicators.
Never exposes: passwords, emails, phone numbers, private account data.

### Ranking algorithm — NOT FINAL
Should consider test performance, learning efficiency, completed lessons, consistency and
other meaningful achievements. Provisional idea: 70% assessment quality / 30% efficient
completion time — **not approved**. A proposal with normalisation, tie-breakers and
anti-cheating measures must be presented and approved before implementation. Must be
configurable. Must not reward rushing.
**Approved 2026-12-16 (P7-1…P7-6):** "Learning Score" 0–1000 = 40 % quiz quality (attempt
factors 1.0 / 0.85 / 0.7 / 0.6 after a rewatch) + 30 % progress (capped at a target) + 20 %
consistency + 10 % badges; course boards 45/35/20 without badges; no speed component; weights,
targets and factors editable by the admin. Details: docs/ARCHITECTURE.md §10.

## 7. Coding Games

Separate section teaching programming logic through interactive challenges.
- Block-based programming (Blockly or similar), Scratch-inspired but **original** identity.
- Drag/connect blocks, build logic, run, see visual results, progressive difficulty.
- Block categories: movement, actions, conditions, loops, variables, logic, events.
- Game ideas: move to target, maze, collect with loops, avoid obstacles with conditions,
  simple algorithms, debug incorrect sequences.
- **Safety**: never execute arbitrary student code on the server. Constrained environment,
  limited predefined blocks/commands, execution limits, validation, sandboxing.

## 8. Student dashboard

- **Header**: greeting, avatar, notifications, level, XP.
- **Continue learning**: current course, last lesson, course progress, continue button.
- **Progress**: completed lessons, total learning time, quiz success rate, level, XP progress,
  weekly activity.
- **Daily missions** (e.g. complete a lesson, pass a quiz, solve a challenge, earn XP).
- **Leaderboard preview**: top students + current student's position.
- **Recent achievements**.
- **Coding games** entry point.
Not overcrowded; clear hierarchy and spacing.

## 9. Admin panel (SUPER ADMIN only)

- **Dashboard**: total/active students, total courses/lessons, completed lessons, average quiz
  performance, activity, recent achievements, usage stats.
- **Students**: create, edit, view, activate/deactivate, reset password, progress, completed
  courses, test results, achievements.
- **Courses**: create, edit, delete/archive, modules (create/reorder), lessons, attach video,
  lesson requirements, mandatory tests, publish/unpublish.
- **Quizzes**: questions, options, correct answers, explanations, passing score, attempt
  limits, student results.
- **Rewards**: badges, XP rewards, level thresholds, achievements, reward history.
All content managed without editing source code.

## 10. Design system

Direction: **Blue & White + Friendly 3D + Gamification UI**. Premium, modern, friendly; not
childish, cartoonish or noisy.

### Colour tokens
| Token | Value |
|---|---|
| Primary Blue | `#2563EB` |
| Deep Navy | `#172554` |
| Sky Blue | `#60A5FA` |
| Light Blue | `#EFF6FF` |
| White | `#FFFFFF` |
| Main Background | `#F8FAFC` |
| Primary Text | `#0F172A` |
| Secondary Text | `#64748B` |
| Success Green | `#22C55E` |
| Reward Gold | `#FBBF24` |
| Coral | `#FB7185` |
| Violet | `#8B5CF6` |
| Cyan | `#06B6D4` |

Blue/white dominant; accents used selectively. All tokens centralised (SCSS variables / CSS
custom properties) — no scattered hard-coded colours.

### Typography
**Plus Jakarta Sans** (headings, primary UI) · **Inter** (body, forms, statistics).
Verify Uzbek Latin glyph support (e.g. `Oʻ oʻ Gʻ gʻ` with U+02BB). Consistent type scale.

### Icons
**Lucide Angular**; consistent size, stroke, alignment, colour. No emoji as UI icons
(sparingly allowed in motivational messages).

### Illustrations / 3D
Original 3D-inspired assets for mascots, avatars, trophies, medals, badges, XP, milestones.
Lightweight and optimised; not on every screen.

### Components
Cards 16–20px radius · buttons ~12px · inputs ~12px · soft shadows · clear borders ·
comfortable, consistent spacing · transitions 150–250ms · subtle hover/focus/loading/success
animation · respect `prefers-reduced-motion`.

## 11. Layout

- **Student sidebar**: Dashboard · My Courses · Video Lessons · Coding Games · Leaderboard ·
  Rewards · My Profile. Responsive; mobile navigation pattern on small screens.
- **Admin sidebar**: Dashboard · Students · Courses · Modules & Lessons · Video Library ·
  Quizzes · Leaderboard · Rewards · Analytics · Settings.
- Separate layouts and permissions for admin and student.

## 12. Initial UI prototype (Phase 1 gate)

Only three student screens before approval:
1. **Student Dashboard** — greeting, avatar, XP/level, continue learning, course progress,
   daily missions, leaderboard preview, recent achievements, coding games entry.
2. **Video Lesson + Quiz** — course/module navigation, player, lesson info, video progress,
   quiz UI, attempt counter, passing score, results.
3. **Leaderboard** — ranking, avatars, XP, levels, current student's position, weekly/overall.

Realistic sample data, clearly separated from real backend data.

## 13. Technical stack (approved)

- **Frontend**: Angular, TypeScript, SCSS, standalone components, Router, Reactive Forms,
  HttpClient, CDK where appropriate.
- **Backend**: NestJS, TypeScript, REST, server-side validation, authn/authz, modular.
- **Database**: PostgreSQL.
- **ORM**: evaluate Prisma or alternative (decision requires approval).
- **Candidate libraries** (add only when justified): Lucide Angular, Angular CDK, GSAP,
  Lottie, Rive, Blockly, a chart library.

## 14. Architecture

Frontend feature structure: `core/{auth,guards,interceptors,services,models}`,
`shared/{components,directives,pipes,ui}`, `features/{auth,student-dashboard,courses,lessons,
quizzes,coding-games,leaderboard,rewards,profile,admin}`, `layout/{student-layout,admin-layout}`,
`assets/`, `styles/`.

Backend modules: `common, config, database, auth, users, students, courses, modules, lessons,
videos, quizzes, attempts, progress, gamification, rewards, leaderboard, coding-games,
analytics`. Thin controllers, services hold business rules, DTO validation, role-based authz.

Candidate entities: User, StudentProfile, Course, CoursePrerequisite, Module, Lesson, Video,
LessonProgress, Quiz, Question, AnswerOption, QuizAttempt, QuizAnswer, StudentCourseProgress,
XPTransaction, Level, Achievement, StudentAchievement, Reward, CodingGame, CodingGameAttempt,
LeaderboardSnapshot. Normalised schema, migrations, indexes, constraints; avoid storing derived
values unless caching/snapshots are justified.

## 15. Security

Password hashing · authentication · RBAC · protected admin routes/APIs · server-side
validation · sanitisation · rate limiting · secure session/token handling · CORS · protection
against common web vulnerabilities · safe error handling · env-based secrets · **audit log for
important admin actions**. No hard-coded secrets; never commit `.env` with credentials.

## 16. Performance and responsiveness

Desktop, laptop, tablet, mobile. Optimised images, lazy loading, efficient change detection,
subscription cleanup, pagination, DB indexing, efficient video loading, lightweight animation.

## 17. Testing — mandatory scenarios

1. Student cannot access admin routes.
2. No public account creation.
3. No more than 3 attempts before rewatch.
4. A failed test cannot be marked as passed.
5. Rewatch condition required before a new attempt set.
6. XP cannot be awarded twice for the same event.
7. Student cannot read another student's private data.
8. Leaderboard exposes no private data.
9. Unauthorised API requests are rejected.
10. Invalid/expired sessions handled correctly.

## 18. Phases (see `docs/DEVELOPMENT_PLAN.md`)

0 Audit · 1 Architecture & design system (+3 prototype screens) · 2 Auth & core foundation ·
3 Admin panel · 4 Student platform · 5 Quiz engine · 6 Gamification · 7 Leaderboard (formula
approval first) · 8 Coding games · 9 Analytics & polish · 10 Security, testing, deployment.

## 19. Required documentation

`README.md`, `CLAUDE.md`, `docs/PROJECT_SPEC.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`,
`docs/API.md`, `docs/DESIGN_SYSTEM.md`, `docs/DEVELOPMENT_PLAN.md`, `docs/CHANGELOG.md`.
