# Design System

Direction: **Blue & White + Friendly 3D + Gamification UI** — premium SaaS clarity with warm,
game-like reward moments. Blue/white dominate; accents appear only for status and rewards.

Source of truth: `frontend/src/styles/_tokens.scss`. Components use `var(--ck-…)` tokens only —
**no literal colours, radii, shadows or durations in component styles.**

## Colour

**Themes (Phase 14).** Light is the default token set; dark overrides only the semantic tokens under `:root[data-theme='dark']`. `ThemeService` sets the attribute (device setting until the child chooses; choice kept in `localStorage` `ck.theme`). Use semantic tokens in components, never a palette token for text or surfaces. `--ck-color-heading` = headings and brand name; `--ck-color-brand` = fixed blue for gradients that carry white text; `--ck-color-primary-tint` = a stronger primary wash; `--ck-color-text-inverse` stays white.

| Token | Value | Use |
|---|---|---|
| `--ck-color-primary` | `#2563EB` | Primary actions, active nav, progress |
| `--ck-color-ink` | `#172554` | Deep navy hero panels, strong headings on light blue |
| `--ck-color-accent` | `#60A5FA` | Secondary highlights, gradients with primary |
| `--ck-color-primary-soft` | `#EFF6FF` | Selected rows, soft chips, icon wells |
| `--ck-color-surface` | `#FFFFFF` | Cards |
| `--ck-color-bg` | `#F8FAFC` | Page background |
| `--ck-color-text` | `#0F172A` | Body text |
| `--ck-color-text-muted` | `#475569` | Secondary text (slate-600; see note below) |
| `--ck-color-success` | `#22C55E` | Passed, completed, correct |
| `--ck-color-reward` | `#FBBF24` | XP, coins, gold medals, streaks |
| `--ck-color-danger` | `#FB7185` | Incorrect answers, locked, errors |
| `--ck-color-magic` | `#8B5CF6` | Achievements, rare rewards |
| `--ck-color-info` | `#06B6D4` | Coding games, info |

Tints (`--ck-tint-*`) are 12–16% mixes of an accent over white for chip/icon backgrounds.

Contrast (WCAG, computed): white on `#2563EB` 5.17:1 ✅ AA · muted `#475569` on white 7.6:1,
on `#F1F5F9` / `#EFF6FF` ≥6.9:1 ✅ AA (the palette's `#64748B` is only 4.3:1 on those tinted
cards, so since task 1.12 it is not used for text) · navy on gold 8.8:1 ✅ · white on violet 4.23:1 (large text only) ·
gold 1.67, green 2.28, coral 2.69, cyan 2.43 on white ❌. Therefore gold/green/coral/cyan are
**never** text colours on white — they are fills with navy/dark text, or icon/bar colours that
always sit next to a text label.

## Typography

| Role | Font | Token |
|---|---|---|
| Headings, nav, buttons, big numbers | Plus Jakarta Sans (variable) | `--ck-font-display` |
| Body, forms, tables, statistics | Inter (variable) | `--ck-font-body` |
| Code snippets | System monospace | `--ck-font-mono` |

Self-hosted via `@fontsource-variable/*` (OFL-1.1); no Google Fonts request at runtime.

**Glyph coverage check (2026-12-12)** against the packaged unicode ranges:
- Uzbek Latin `Oʻ oʻ Gʻ gʻ` (U+02BB modifier letter turned comma) and `ʼ` (U+02BC): ✅ both fonts.
- Russian basic Cyrillic (U+0400–045F): ✅ Inter · ❌ **Plus Jakarta Sans** (only Cyrillic-ext).
  Mitigation: `--ck-font-display` lists Inter second, so Cyrillic headings fall back per glyph to
  Inter. To revisit when the Russian locale ships (options: accept fallback, or choose a display
  font with full Cyrillic such as Manrope or Onest — requires approval).

Scale (16px base): xs 12 · sm 14 · md 16 · lg 18 · xl 22 · 2xl 28 · 3xl 34.
h1 34/800 · h2 28/700 · h3 22/700 · h4 18/600. Numbers use `.ck-num` (tabular figures).

## Spacing, radius, elevation

- Spacing: 4px grid, `--ck-space-1` (4px) … `--ck-space-12` (48px).
- Radius: controls 12px (`--ck-radius-control`), cards 18px (`--ck-radius-card`), pills 999px.
- Shadows: soft, navy-tinted `sm / md / lg`; `--ck-shadow-primary` only for the main CTA.
- Cards: white surface, 1px `--ck-color-border`, `--ck-shadow-sm`, padding `--ck-space-6`.

## Motion

**Activity heatmap (Phase 16):** columns = weeks, rows = Monday–Sunday; 5 levels from `--ck-color-success` mixed into `--ck-color-surface-muted`; each square has a tooltip and the card has a text summary (colour is never the only signal).

**Phase 15 animations** are CSS-only (`transform`/`opacity`/`clip-path`), one-shot, no flashing. They stop under the device's reduce-motion setting and under `:root[data-motion='off']` (profile switch, `MotionService`). `--ck-font-mono` = JetBrains Mono (self-hosted) for terminal-style text and track chips. Track chips use original glyphs (`</>`, `{ }`, `JS`, `TS`, Lucide icons), never brand logos.

150 / 200 / 250ms (`--ck-duration-fast/base/slow`), `--ck-ease-out` for UI, `--ck-ease-spring`
only for reward moments (XP pop, badge unlock). `prefers-reduced-motion: reduce` sets all
durations to 0 globally and shortens CSS animations to one near-instant run. JS-driven motion
must check it too (e.g. the lesson page's rewatch scroll uses `behavior: 'auto'` then).

## Accessibility checklist (task 1.12)

- Skip link → `#main-content`; one `h1` (top bar), no skipped heading levels.
- Keyboard focus: global `:focus-visible` ring; `ckButton` uses a 3px primary **outline** so
  variant shadows can't hide it.
- Mobile drawer: `role="dialog"` + `aria-modal` while open, focus moves to "Close menu", the
  page and tab bar are `inert`, Escape/scrim close it and focus returns to "Open menu"; it
  closes automatically when the viewport grows to the desktop layout.
- Tap targets ≥ 24×24 px (icon buttons 44×44; text links get vertical padding).
- Text contrast ≥ 4.5:1 everywhere, checked with an in-browser audit at 375 / 768 / 1440 px.
- Native controls for choices (radios, checkboxes, select), visually hidden labels where the
  visual label is an icon or position.

## Breakpoints

`sm 640 · md 768 · lg 1024 · xl 1280` via `@use 'breakpoints' as bp; @include bp.up(lg) {…}`.
Student layout: sidebar ≥ lg, bottom tab bar below lg.

## Icons

`@lucide/angular` (ISC). Default size 20px, stroke 2 (1.75 at ≥24px). Icons inherit
`currentColor`. Icon-only buttons always have an `aria-label`. No emoji as UI icons.

## Components (shared/ui)

Location: `frontend/src/app/shared/ui/` (barrel `index.ts`). All standalone, OnPush,
signal inputs, token-only styles. Shared tone type `CkTone` =
`primary | success | reward | danger | magic | info | neutral` (Sass mixin `tones.host-classes`).

| Component | Selector | Inputs | Notes |
|---|---|---|---|
| Button | `button[ckButton]`, `a[ckButton]` | `variant` primary/secondary/ghost/reward · `size` sm/md/lg · `block` | Keeps native element semantics; 36/44/52px heights |
| Card | `ck-card` | `padding` none/sm/md/lg · `interactive` | 18px radius, hover lift when interactive |
| ProgressBar | `ck-progress-bar` | `value`* · `max` · `label`* · `tone` · `size` | `role=progressbar`, value clamped to [0,max] |
| Badge | `ck-badge` | `tone` | Pill label |
| Avatar | `ck-avatar` | `name`* · `theme` · `size` sm/md/lg/xl · `level` | `role=img` with label; **placeholder art** |
| StatTile | `ck-stat-tile` | `icon`* · `label`* · `value`* · `hint` · `tone` | Icon well + label + big number |

Global helpers (`_base.scss`): `.ck-icon-btn` (44px square icon button, needs `aria-label`),
`.ck-num` (tabular figures), `.ck-muted`, `.ck-visually-hidden`.

## Student layout

`layout/student-layout` (shell, top bar, bottom tab bar) + `layout/student-sidebar`.
- ≥1024px: sticky 256px sidebar with nav and sign-out. Since 4.6 there is no level card,
  XP line or notification bell (they showed sample data, P4-7); they return with their APIs.
- <1024px: menu button opens the sidebar as a drawer (scrim click / Esc / navigation closes it);
  bottom tab bar with 5 items using short labels (full label as `aria-label`).
- Skip-to-content link; active link has `aria-current="page"`; page title from route
  `data.title`.

## Screen 1 — Student Dashboard (real API since task 4.6)

`features/student-dashboard/` on `GET /me/dashboard`. Layout (≥1280px): full-width hero
(greeting with the real first name + one line chosen from the data, mascot); main column
(continue-learning card — "Start learning"/"Continue learning", lesson n · title, course
progress, Start/Continue button to `/lessons/:id`; or an "All caught up!" / "No lessons yet"
card; stats row: lessons completed, videos watched, watch time, courses started + completed, quizzes passed with average score — 5.7)
+ side column (since 6.6, from `GET /me/progress`): "My level" card (`ck-level-card`: yellow
level pill, total XP, progress bar, "n XP to Level n+1" / "Top level reached"), "Daily
missions" (3 rows with icon, title, "+10 XP" chip, "Done for today"/"Not done yet", n/3 badge,
"New missions every day at midnight (Tashkent time)"), "Recent achievements" (3 newest earned
medals, "All rewards" link), "This week's top" (since 7.6: top 3 from `GET /leaderboard`, the
student's own row after a "···" gap when lower, or "Complete a lesson this week to join the
board"; hidden if the request fails) and, since 8.6, the "Robo Maze" card ("n of 12 levels solved" and
"Start playing" / "Play level n" to the next open level, or "See levels"; without the numbers it still links to
`/games`). Below 1280px
everything stacks. Loading text and error alerts (the side column fails on its own). No sample
data. The prototype widgets still waiting for APIs (weekly activity, leaderboard preview, games
promo) stay in `components/` with their tests, unused.

Reward visuals: achievement medallions (`features/rewards/achievement-medal`) are CSS-gradient
discs by tier (gold, silver, bronze), the server's Lucide icon inside; a locked badge is a grey
disc with a lock and "locked" for screen readers. Podium ranks use gold/silver/bronze fills with
navy text.

## Screen — Rewards (real API since task 6.6)

`features/rewards/rewards-page`, route `/rewards`, `GET /me/progress`. ≥1280px two columns:
main "Badges · n of 8" — every achievement as a bordered row (medal, title, description,
"Tier · +XP · earned 2 days ago" or "· locked"), 2 per row from md; side: "My level"
(`ck-level-card`), "Daily missions", "Recent XP" (latest 10: "Badge: …", "Mission: …",
"Lesson completed"… with time ago and "+n"). Loading text; error alert with retry.

**Quiz result rewards** (since 6.6): under the score, a warm yellow panel — "+n XP", "Level up!
You reached Level n." when the level rose, XP lines grouped by source ("Daily mission ×2 +20"),
and each new badge as a 48px medal with title and description. Shown only when the response
earned XP.

## Screen 2 — Video Lesson (real API since task 4.5)

Route `/lessons/:id` (`features/lessons/lesson-page`); `/lessons` redirects to `/courses`, and
the separate "Video Lessons" nav item was removed (lessons are reached through courses).
Breadcrumbs (My Courses › course › module › Lesson n) → two columns from `xl` (main: player,
lesson info, quiz card, previous/next; side: module outline). Below `xl` everything stacks.

- **Player** — `ck-file-player` (native `<video controls>`, MP4) or `ck-youtube-player`
  (official IFrame player on youtube-nocookie.com, P4-5). 16:9, navy surface, card radius.
  Created only after the resume point is known; a friendly alert explains when YouTube is
  blocked (e.g. by an extension). The Phase 1 simulated player and segment strip are gone.
- **Lesson info** — lesson number, minutes, state badge (text), description, watch box
  ("Watch 90% of the video to unlock the quiz" / "Video watched", server coverage %, "Skipping
  ahead doesn't count"), objectives.
- **Quiz panel** (real API since 5.6, `features/quizzes`) — header: questions · pass score ·
  attempts per round, Passed / Locked badge. Overview: "Round N · attempts" dots (used / next /
  left) and one state — watch first; ready ("Start attempt n of 3"); open attempt ("Continue
  attempt n"); locked ("Quiz locked — rewatch the video" + Rewatch, which scrolls to the
  player); passed ("Quiz passed · n%" + See answers). Taking: question n of N, attempt badge,
  progress bar, jump dots, radio (one answer) or checkbox (multiple-choice) options, code block,
  image with alt text, Back / Next / Submit (enabled when every question is answered). Result:
  score ring, message, review list "Your answer"; P5-4: a failed attempt never shows the right
  answers or explanations ("unlock once you pass"); a passed one adds "Right answer" and the
  explanation. Actions: Try again / Rewatch video / Next lesson + Back to quiz.
- **Pager** — previous lesson button; next lesson button, or "Next: … (finish this lesson
  first)" with a lock icon when it is locked.
- **Outline** — module lessons with state icons; open lessons are links, locked ones are not;
  `aria-current="page"` on the current lesson; state text for screen readers.
- After two failed heartbeats in a row: alert "Your watching progress is not being saved right
  now…" (clears on the next success).
- After a pass or a lock the page reloads the lesson, video progress (a lock starts a new watch
  cycle at 0 %) and outline, so the next lesson opens without a page refresh.

## Screen — My Profile (real API since task 4.7)

`features/profile/profile-page`, route `/profile`. One column (max 960px):
- **Who card** — xl avatar, public display name, full name, `@username`, and a soft info line
  "Want to change your name or password? Ask your teacher." (P4-6: no editable name or
  password fields).
- **Avatar picker** — `role="radiogroup"` of 7 theme buttons (lg avatar + label, check mark on
  the selected one, `aria-checked`). Choosing saves at once (`PUT /me/avatar`); the choice
  shows immediately, rolls back with an alert if the server refuses; "Avatar saved!" in a
  status line. The top-bar avatar updates too (CurrentIdentity).
- **My learning** — five stat tiles (incl. "Quizzes passed", 5.7) (from `GET /me/dashboard`) and the started courses with
  progress bars linking to the course page (from `GET /courses`); "Avatar accessories are
  coming soon."
- **Level and badges** (since 6.6, under the who card) — `ck-level-card`, earned badges as 48px
  medals with titles (or "No badges yet…"), "See all rewards" link.
- The theme list lives in `shared/ui/avatar/avatar-themes.ts` (plain data, so `core/auth` can
  use it without pulling UI components into the initial bundle).

## Screen 3 — Leaderboard (real API since task 7.5)

Route `/leaderboard` (`features/leaderboard/leaderboard-page`, `GET /leaderboard`).

- **Filters** — period segmented control (native radios: This week · This month · All time) and
  a course `<select>` (All courses + each published course from `GET /courses`). Choosing a
  course shows that course's board and disables the period control. A live "scope" line
  announces "This week · n students" or "<Course> · course board · n students".
- **Podium** — top 3; DOM order 1·2·3, CSS order 2·1·3. Gold / silver / bronze steps with ink
  text; crown on #1; "n pts · Lv n"; the current student's step gets a primary inset ring.
- **Rankings** — `li[ckLeaderboardRow]` from 4th place: rank, avatar, name, badge count (hidden
  below `md`), level, score in points. If the student is ranked outside the listed rows, a "···"
  gap and their own row follow. "(you)" never truncates; the name does.
- **Your position** — rank of N, points and level, "n more points to reach #k" (or a #1
  message); not yet ranked → "Complete a lesson in this period/course to join the board!".
- **How is my score calculated?** — one row per part (Quiz quality, Progress, Learning days,
  Badges — no badges on course boards): label, "n% · weight w%", a small progress bar, a hint.
- **How ranking works** note — plain-language summary of P7-1 (rushing does not help) and what
  others can see.
- **States** — loading text, error alert with retry, empty board with "Go to my courses".
- **Privacy** — rows carry only rank, display name, avatar theme, level, XP, badges, score and
  `isYou` (P7-4). The order and every number come from the server.

## Sign-in screen (task 2.7)

- ≥1024px: two columns — navy→blue gradient intro with the mascot ("Ready to code?") and a
  white form column. Below 1024px only the form (the intro is decorative, `aria-hidden`).
- Inputs 48px high, visible labels, `autocomplete="username"` / `current-password`, show/hide
  password toggle (44px, `aria-pressed`). Field errors linked with `aria-describedby`.
- Messages: info notice (`role="status"`) when sent from a protected page; error notice
  (`role="alert"`, danger tint, dark text) with child-friendly copy per error code — never
  says whether the username exists. After a failure the password is cleared and focused.
- "Forgot your password? Ask your teacher to reset it." — there is no self-service reset.
- Sign out: last item in the student sidebar/drawer; on the admin landing page a secondary button.

## Admin layout (task 3.3)

- Desktop-first. ≥1024px: sticky sidebar (brand "CodeKids Admin", sections Dashboard ·
  Students · Courses · Audit log, account name + Sign out at the bottom). Below 1024px: brand
  and Sign out in one row, sections as a horizontally scrollable bar — no drawer.
- Dashboard: `ck-stat-tile` groups (Students, Content), "Recent activity" list with relative
  times, and a "Learning statistics" card that says plainly the numbers arrive in Phases 4–6.
  Loading text, error card with "Try again". No sample data in the admin area.

## Forms (task 3.4)

Global classes in `src/styles/_forms.scss`: `.ck-field` (label + control + hint/error),
`.ck-label`, `.ck-optional`, `.ck-input` (inputs and selects, 44px high, `aria-invalid`
shows the danger border), `.ck-hint`, `.ck-field-error` (text colour + danger bullet, never
colour alone), `.ck-notice` (+ `.error`, `.success`) for messages above a form. Each error is
linked to its control with `aria-describedby` or announced with `role="alert"`.

## Admin students screens (task 3.4)

- List: search (300 ms debounce), status and sort selects, "New student"; table scrolls
  inside its frame on small screens; "Showing x–y of n" + Previous/Next. Filters live in the
  URL. Different empty states for "no students yet" and "no matches".
- Create: two-column form (one column on phones); password choice "Generate an easy
  password" (default) or "Type a password". After saving, a green credentials card shows the
  username and password **once**, with a copy button.
- Detail: Details form on the left, Account card on the right (≥1280px). Deactivate and reset
  password ask for confirmation inline (no modal) and say what happens to the student.
- Detail → "Learning progress" card (task 4.8, read-only, full width below): summary list
  (lessons completed, videos watched, watch time, courses, last activity), one collapsible
  `<details>` per started course (first open) with a progress bar and a lesson table (state
  badge, credited watch time m:ss, watched / completed dates, last activity; scrolls
  horizontally inside its frame on small screens), and a "Not started: …" line.

## Admin courses screens (task 3.7)

- List: numbered catalogue rows (title, URL name, level, module/lesson counts, status badge)
  with ↑/↓ buttons for order (P3-4, no drag-and-drop library). Status badges: Draft neutral,
  Published success, Archived reward.
- Course: header with status actions (Publish / Archive… / Delete… — archive and delete
  confirm inline; delete only for drafts). A failed publish lists what is missing.
  Modules as cards with rename, ↑/↓, status actions; lessons inside show ✓ Video / ✓ Quiz
  and link to the lesson page; inline "Add lesson" and "Add module" fields.
  Below: Details form and Prerequisites checklist (two columns ≥1280px).
- Lesson: breadcrumb to the course, publish checklist, Details form (objectives one per line)
  and a Video card: YouTube or MP4 link, "Check link" shows the student's player
  (iframes only for `https://www.youtube-nocookie.com/embed/`), length as min + s,
  must-watch %, check interval. A published lesson's video is shown locked.

Admin student progress (since 6.7): the stats list adds "Level n · X XP" and "Missions today
n/3", and a "Badges" row shows earned medals (36px) with titles, or "None yet". The admin
dashboard's "Learning statistics" card adds "XP earned" and "Badges earned".

## Screen — Admin Analytics (task 9.3)

Route `/admin/analytics` (sidebar "Analytics", chart-column icon), data from `GET /admin/analytics`.
Stacked cards: **Activity · last 30 days** — own SVG bar chart (`ck-bar-chart`, primary colour,
one bar per Tashkent day = active students, grid lines, first/last date, a `<title>` tooltip per bar
and one `aria-label` sentence for the whole picture; no chart library, P9-1), a note with the
30-day totals, or "No learning activity…" when everything is zero; **Courses** — per course
"n started · n completed" and a table (lesson, started, completed with %, quiz attempts, average
score, waiting to rewatch; horizontal scroll on narrow screens, `th scope`, visually hidden
caption); **Hardest questions** (prompt, lesson, answers, danger progress bar with "% wrong") and
**Robo Maze** (12 success bars of solves, count and mean stars) side by side from `lg`;
**Students to check in on** (public display names, "last seen …/never"). Loading text, error alert
with "Try again", empty explanations for each card. "Updated … · refreshed at most once a minute".

## Screen — Coding games hub (task 8.6)

Route `/games`, data from `GET /games/maze/levels`. Intro card: bot tile, "Robo Maze", one-line
goal, progress bar ("n of 12 levels solved · s of 36 stars") and a primary button ("Start playing" /
"Play level n") to the first open level. Below, the levels grouped by concept (Steps in order,
Loops, Conditions) as a grid of 140 px tiles: number, three stars (reward colour when earned),
title. States: solved = success tint, next = 2 px primary border, locked = dashed muted tile with a
lock and no link. Each tile has an aria-label ("Level 3, …, open"). Hover lift is off with reduced
motion. Loading text and an error alert with "Try again". Rewards: the "puzzle" and "crown" badge
icons are mapped, and XP history reads "Robo Maze: level n".

## Screen — Robo Maze level (task 8.5)

Route `/games/maze/:code` (lazy chunk with Blockly, ~757 kB / 163 kB gzipped; the initial
bundle is unchanged). Header: "Robo Maze · Level n of 12 · <concept>", title, goal sentence,
"All levels" link. ≥ lg two columns: the Blockly editor card (480 px high; flyout with the
level's blocks; token colours: start = success, motion = primary, loops = magic, logic = info;
`thrasos` renderer, not a Scratch look) and a side column with the maze, controls and feedback.
- **Maze** — CSS grid of 36–60 px cells (wall = slate-300, start tinted primary, goal tinted
  success with a flag); Robo = Lucide bot + a small arrow for the facing; moves/turns animate
  with a transform transition (none with reduced motion); `role="img"` with a live description
  ("Robo is in column 3, row 1, facing down").
- **Controls** — Run (whole program, animated by speed slow/normal/fast; instant with reduced
  motion), Step (one frame per press), Reset; block count "n blocks · best possible n · your
  best n".
- **Feedback** — the engine's problems as an error list; a plain-language hint after each run
  (yellow), green "Robo reached the flag!"; a solved run is sent to the server ("Checking your
  solution…") and the result card shows 1–3 stars, "Level solved!", "+n XP", new badges, Next
  level / All levels and Try again. "Clear all blocks" resets the editor.
- Locked level → card "This level is still locked" with "Back to levels".

## Admin ranking settings (task 7.6)

Route `/admin/ranking`, nav item "Ranking" (trophy icon). Four cards (fieldsets): board weights
(4 inputs + live "Total n %", red when not 100), course weights (3 + total), progress targets
(2), quiz quality factors (4). Number inputs in a 2-column grid from md. Problems the admin can
fix are listed under the cards while typing (ranges, sums, "must not reward more attempts").
"Save settings" is enabled only for a valid change; "Undo changes" restores the saved values.
Server refusals show in a problem notice; success: "Saved. Leaderboards use the new settings
now." The intro says every board changes at once and the change is audited.

## Admin quiz editor (task 3.9)

- Full-width Quiz card under the lesson's Details and Video. No quiz yet → one "Create quiz"
  button (defaults 80 % / 3 attempts). Rules row: pass %, attempts before rewatching,
  shuffle; "Save rules" only enables when something changed and is valid.
- Questions as numbered cards: type, points, prompt, code in a muted mono block, options with
  the right ones ticked (green check + visually-hidden "Correct:"). ↑/↓ and edit icon buttons;
  "Delete…" asks inline.
- Question form opens in place: type select with a one-line hint, points, question, code +
  language, answers (radio for one-answer types, checkboxes for multiple choice, fixed
  True/False rows), "Image and explanation" in a disclosure. Errors show under each field,
  including the server's per-option messages.
- When the lesson is published the card says the quiz is locked and shows it read-only.

## Admin audit log (task 3.10)

- One-line intro ("entries cannot be edited or deleted"), then filters: action, item type,
  from / to dates; "Clear filters" appears only when something is filtered. Filters live in
  the URL.
- Table (scrolls inside its frame on phones): When (relative + exact time), Action (readable
  label + code), Who (username button = only this person's entries; "No signed-in user" for
  failed sign-ins), Item (type, name — course names link to the course — and "History"),
  Details (metadata lines, IP). A removable chip says what a row click narrowed to.
- Pager uses "Newer" / "Older".

## Student courses screens (task 4.4)

- **My Courses** (`/courses`): pill filter "All courses" / "Started" (`?show=started`, P4-1);
  responsive card grid (min 18rem). Card = cover (admin image or primary→accent gradient
  with a book icon, decorative), level badge, Completed / Locked badge (icon + text), title,
  3-line description, lessons + duration, progress bar with "x of y lessons completed", or
  "Finish … first" when locked. Locked cards grey the cover only; text keeps full contrast.
- **Course page** (`/courses/:slug`): back link, hero (cover + intro, progress, "Start with /
  Up next"), prerequisites panel (danger tint when it blocks), modules as cards with numbered
  lesson rows: state icon in a round well + title + minutes + state badge. The next lesson row
  has a primary outline. States always carry text (Locked, Ready to start, Watching, Quiz next,
  Rewatch needed, Completed); coloured icons sit next to that text.
- Loading, error-with-retry, empty and not-found states on both pages.
- Open lesson rows link to `/lessons/:id` (4.5); the hero has a "Start course" / "Continue"
  button to the next lesson.

## Illustrations

Original only. Phase 1 uses original SVG/CSS avatars and reward shapes as placeholders; the
final 3D asset pipeline is a later decision.

- **Mascot** (`shared/illustrations/mascot`): original friendly round robot drawn in SVG with
  tokens; waves twice on load, antenna glows; both animations disabled by reduced motion.
