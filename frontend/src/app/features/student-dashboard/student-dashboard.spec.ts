import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { apiErrorInterceptor } from '../../core/api/api-error.interceptor';
import { AuthService, SessionUser, authInterceptor } from '../../core/auth';
import { provideRouter } from '@angular/router';
import { LeaderboardEntry } from '../leaderboard/models/leaderboard.models';
import { DailyMissions } from './components/daily-missions/daily-missions';
import { DashboardHero } from './components/dashboard-hero/dashboard-hero';
import { LeaderboardPreview } from './components/leaderboard-preview/leaderboard-preview';
import { RecentAchievements } from './components/recent-achievements/recent-achievements';
import { WeeklyActivity } from './components/weekly-activity/weekly-activity';
import { DASHBOARD_URL, DashboardView } from './dashboard-api';
import { GAMES_URL, LevelView } from '../games/games-api';
import { LEADERBOARD_URL } from '../leaderboard/leaderboard-api';
import { PROGRESS_URL, StudentProgress } from '../rewards/rewards-api';
import { DayActivity } from './models/dashboard.models';
import { Translator } from '../../core/i18n/translator';
import { StudentDashboard, formatDuration } from './student-dashboard';

const MAZE_LEVEL: LevelView = {
  code: 'maze-01', number: 1, title: 'First steps', concept: 'sequence', grid: ['S..G'], startDir: 'E', blocks: ['move'],
  optimalBlocks: 3, goal: 'Reach the flag.', state: 'OPEN', stars: null, bestBlocks: null,
};

// Test fixtures for the widgets kept for later phases (not shown on the page since 4.6).
const TOP: LeaderboardEntry[] = [
  { rank: 1, publicDisplayName: 'Timur R.', avatarTheme: 'astronaut', level: 9, xp: 820, badges: 6, score: 912, isYou: false },
  { rank: 2, publicDisplayName: 'Malika S.', avatarTheme: 'coder-girl', level: 8, xp: 765, badges: 5, score: 870, isYou: false },
  { rank: 3, publicDisplayName: 'Bekzod A.', avatarTheme: 'dragon', level: 8, xp: 710, badges: 5, score: 845, isYou: false },
];
const ME: LeaderboardEntry = { rank: 6, publicDisplayName: 'Aziza K.', avatarTheme: 'fox', level: 7, xp: 540, badges: 3, score: 684, isYou: true };
// GET /me/progress shape (docs/API.md), served by HttpTestingController — not UI sample data.
const PROGRESS: StudentProgress = {
  level: { level: 2, totalXp: 180, levelStartXp: 100, nextLevelXp: 250, progress: 0.533 },
  achievements: [
    { code: 'FIRST_LESSON', title: 'First steps', description: 'Watch your first lesson video.', icon: 'footprints', tier: 'BRONZE', xp: 25, earnedAt: '2026-12-15T10:00:00Z' },
    { code: 'PERFECT_SCORE', title: 'Perfect score', description: 'Score 100% on a quiz.', icon: 'star', tier: 'SILVER', xp: 50, earnedAt: '2026-12-16T10:00:00Z' },
    { code: 'COURSE_COMPLETE', title: 'Course champion', description: 'Complete a whole course.', icon: 'trophy', tier: 'GOLD', xp: 100, earnedAt: null },
  ],
  missions: {
    day: '2026-12-16',
    items: [
      { code: 'WATCH_VIDEO', title: 'Watch a lesson video to the end', icon: 'circle-play', xp: 10, completed: true },
      { code: 'TAKE_QUIZ', title: 'Take a quiz', icon: 'list-checks', xp: 10, completed: false },
      { code: 'COMPLETE_LESSON', title: 'Complete a lesson', icon: 'circle-check-big', xp: 10, completed: false },
    ],
  },
  recentXp: [],
};

async function mount<T>(type: new () => T) {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(type);
  await fixture.whenStable();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

const tr = (): Translator => TestBed.inject(Translator);

describe('formatDuration', () => {
  it('formats minutes as hours and minutes', () => {
    expect(formatDuration(0, tr())).toBe('0m');
    expect(formatDuration(45, tr())).toBe('45m');
    expect(formatDuration(120, tr())).toBe('2h');
    expect(formatDuration(1130, tr())).toBe('18h 50m');
    expect(formatDuration(-5, tr())).toBe('0m');
  });
});

describe('StudentDashboard page', () => {
  // Backend response shapes (docs/API.md "Student — dashboard"), served by HttpTestingController.
  const STUDENT: SessionUser = { id: 's-1', username: 'aziza.k', role: 'STUDENT', displayName: 'Aziza K.' };
  const DATA: DashboardView = {
    continueLearning: {
      course: { slug: 'html-basics', title: 'HTML Basics' },
      module: { title: 'Tags' },
      lesson: { id: 'l-2', title: 'Links', estimatedMinutes: 12, state: 'VIDEO_IN_PROGRESS' },
      lessonNumber: 2,
      lessonsInCourse: 4,
      lessonsCompleted: 1,
      courseStarted: true,
    },
    stats: { lessonsCompleted: 1, videosWatched: 2, watchMinutes: 75, coursesStarted: 1, coursesCompleted: 0, quizAttempts: 3, quizzesPassed: 1, averageQuizScore: 66.7 },
  };

  async function open() {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(withInterceptors([authInterceptor, apiErrorInterceptor])), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const login = TestBed.inject(AuthService).login({ username: STUDENT.username, password: 'pw' });
    http.expectOne('/api/v1/auth/login').flush({ data: { accessToken: 't-1', expiresIn: 900, user: STUDENT } });
    await login;
    const fixture = TestBed.createComponent(StudentDashboard);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    return { http, fixture, el };
  }

  it('shows the lesson to continue and the real stats, and no sample data', async () => {
    const { http, fixture, el } = await open();
    http.expectOne(DASHBOARD_URL).flush({ data: DATA });
    await fixture.whenStable();
    expect(el.querySelector('h2')?.textContent).toContain('Aziza');
    expect(el.querySelector('ck-continue-learning a[ckButton]')?.getAttribute('href')).toBe('/lessons/l-2');
    expect(el.querySelector('ck-continue-learning')?.textContent).toContain('Lesson 2 · Links');
    const stats = [...el.querySelectorAll('.stats ck-stat-tile')].map((t) => t.textContent?.replace(/\s+/g, ' ').trim());
    expect(stats).toHaveLength(5);
    expect(stats[2]).toContain('1h 15m');
    expect(stats[4]).toContain('Quizzes passed');
    expect(stats[4]).toContain('avg 66.7% · 3 attempts');
    http.expectOne(PROGRESS_URL).flush({ data: PROGRESS });
    await fixture.whenStable();
    expect(el.querySelector('ck-level-card')?.textContent).toContain('Level 2');
    expect(el.querySelector('ck-level-card')?.textContent).toContain('70 XP to Level 3');
    expect(el.querySelector('ck-daily-missions ck-badge')?.textContent?.trim()).toBe('1/3 done');
    // Newest earned badge first; locked ones are not "recent".
    expect([...el.querySelectorAll('ck-recent-achievements .title')].map((t) => t.textContent)).toEqual(['Perfect score', 'First steps']);
    // Robo Maze card from GET /games/maze/levels (Phase 8): progress and a link to the next level.
    expect(el.querySelector('.games a')?.getAttribute('href')).toBe('/games');
    http.expectOne(GAMES_URL).flush({ data: { completed: 1, total: 12, levels: [
      { ...MAZE_LEVEL, code: 'maze-01', number: 1, state: 'COMPLETED', stars: 3, bestBlocks: 3 },
      { ...MAZE_LEVEL, code: 'maze-02', number: 2, state: 'OPEN' },
      { ...MAZE_LEVEL, code: 'maze-03', number: 3, state: 'LOCKED' },
    ] } });
    await fixture.whenStable();
    expect(el.querySelector('.games')?.textContent).toContain('1 of 12 levels solved');
    expect(el.querySelector('.games a')?.textContent).toContain('Play level 2');
    expect(el.querySelector('.games a')?.getAttribute('href')).toBe('/games/maze/maze-02');
    // This week's top 3 from GET /leaderboard (Phase 7), plus the student's own row below.
    const board = http.expectOne((r) => r.url === LEADERBOARD_URL);
    expect(board.request.params.get('limit')).toBe('3');
    board.flush({ data: { board: 'WEEK', course: null, from: null, totalRanked: 6, entries: TOP, you: { eligible: true, row: ME, breakdown: null, nextAbove: null }, generatedAt: '2026-12-16T00:00:00Z' } });
    await fixture.whenStable();
    const preview = el.querySelector('ck-leaderboard-preview')!;
    expect(preview.querySelectorAll('li[ckLeaderboardRow]').length).toBe(4);
    expect(preview.querySelector('li.me')?.textContent).toContain('Aziza K.');
    expect(el.textContent).not.toMatch(/sample data/);
  });

  it('offers to start a course that has not been started', async () => {
    const { http, fixture, el } = await open();
    http.expectOne(DASHBOARD_URL).flush({ data: { ...DATA, continueLearning: { ...DATA.continueLearning!, courseStarted: false } } });
    await fixture.whenStable();
    expect(el.querySelector('ck-continue-learning a[ckButton]')?.textContent).toContain('Start');
  });

  it('says when every open lesson is done', async () => {
    const { http, fixture, el } = await open();
    http.expectOne(DASHBOARD_URL).flush({ data: { continueLearning: null, stats: { ...DATA.stats, coursesCompleted: 1 } } });
    await fixture.whenStable();
    expect(el.querySelector('.nothing')?.textContent).toContain('All caught up!');
  });

  it('shows an error with a retry', async () => {
    const { http, fixture, el } = await open();
    http.expectOne(DASHBOARD_URL).flush({ error: { code: 'INTERNAL', message: 'Server-side English text', details: [], requestId: 'r' } }, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    expect(el.querySelector('[role=alert]')?.textContent).toContain('Could not load your dashboard.');
    el.querySelector<HTMLButtonElement>('[role=alert] button')!.click();
    http.expectOne(DASHBOARD_URL).flush({ data: DATA });
    await fixture.whenStable();
    expect(el.querySelector('ck-continue-learning')).not.toBeNull();
  });
});

describe('DashboardHero', () => {
  @Component({
    imports: [DashboardHero],
    template: `<ck-dashboard-hero firstName="Aziza" message="Keep going" [now]="now()" />`,
  })
  class Host {
    readonly now = signal(new Date(2026, 0, 1, 9, 0));
  }

  it('greets by time of day', async () => {
    const { fixture, el } = await mount(Host);
    expect(el.querySelector('h2')?.textContent).toContain('Good morning, Aziza');
    expect(el.querySelector('.sub')?.textContent).toBe('Keep going');
    fixture.componentInstance.now.set(new Date(2026, 0, 1, 20, 0));
    await fixture.whenStable();
    expect(el.querySelector('h2')?.textContent).toContain('Good evening');
  });
});

describe('DailyMissions', () => {
  const missions = PROGRESS.missions.items.map((m, i) => ({ ...m, completed: i !== 1 }));

  @Component({ imports: [DailyMissions], template: `<ck-daily-missions [missions]="missions" />` })
  class Host {
    readonly missions = missions;
  }

  it('counts completed missions and marks them done', async () => {
    const { el } = await mount(Host);
    expect(el.querySelector('ck-badge')?.textContent?.trim()).toBe('2/3 done');
    expect(el.querySelectorAll('.mission.done').length).toBe(2);
    expect(el.querySelector('.mission:not(.done) .title')?.textContent).toBe('Take a quiz');
    expect(el.querySelector('.mission .xp')?.textContent).toContain('+10 XP');
  });
});

describe('WeeklyActivity', () => {
  const days: DayActivity[] = [
    { day: 'Mon', minutes: 0, isToday: false },
    { day: 'Tue', minutes: 50, isToday: false },
    { day: 'Wed', minutes: 25, isToday: true },
  ];

  @Component({ imports: [WeeklyActivity], template: `<ck-weekly-activity [days]="days" />` })
  class Host {
    readonly days = days;
  }

  it('scales bars to the busiest day and highlights today', async () => {
    const { el } = await mount(Host);
    const bars = Array.from(el.querySelectorAll<HTMLElement>('.bar')).map((b) => b.style.height);
    expect(bars).toEqual(['6%', '100%', '50%']);
    expect(el.querySelector('.col.today .day')?.textContent).toBe('Wed');
    expect(el.querySelector('.total')?.textContent).toContain('75 min');
  });
});

describe('LeaderboardPreview', () => {
  const top: LeaderboardEntry[] = TOP;
  const me = ME;

  @Component({
    imports: [LeaderboardPreview],
    template: `<ck-leaderboard-preview [top]="top" [currentStudent]="me" />`,
  })
  class Host {
    readonly top = top;
    readonly me = me;
  }

  it('shows the top list plus the current student, highlighted', async () => {
    const { el } = await mount(Host);
    const rows = el.querySelectorAll('li[ckLeaderboardRow]');
    expect(rows.length).toBe(top.length + 1);
    const mine = el.querySelector('li.me');
    expect(mine?.querySelector('.rank')?.textContent).toBe(String(me.rank));
    expect(mine?.textContent).toContain('(you)');
  });

  it('renders no private fields', async () => {
    const { el } = await mount(Host);
    expect(el.textContent).not.toMatch(/@|password|phone/i);
  });
});

describe('RecentAchievements', () => {
  @Component({ imports: [RecentAchievements], template: `<ck-recent-achievements [achievements]="items()" />` })
  class Host {
    readonly items = signal<StudentProgress['achievements']>(PROGRESS.achievements.map((a) => ({ ...a, earnedAt: null })));
  }

  it('shows an encouraging empty state, then the medals', async () => {
    const { fixture, el } = await mount(Host);
    expect(el.querySelector('.empty')?.textContent).toContain('first badge');

    fixture.componentInstance.items.set(PROGRESS.achievements.map((a) => ({ ...a, earnedAt: '2026-12-16T09:00:00Z' })));
    await fixture.whenStable();
    expect(el.querySelector('.empty')).toBeNull();
    expect(el.querySelectorAll('.medal').length).toBe(3);
    expect(el.querySelector('.medal.tier-gold')).not.toBeNull();
  });
});
