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
import { DailyMission, DayActivity, RecentAchievement } from './models/dashboard.models';
import { StudentDashboard, formatDuration } from './student-dashboard';

// Test fixtures for the widgets kept for later phases (not shown on the page since 4.6).
const TOP: LeaderboardEntry[] = [
  { rank: 1, displayName: 'Timur R.', avatarTheme: 'astronaut', level: 9, xp: 820, isCurrentStudent: false },
  { rank: 2, displayName: 'Malika S.', avatarTheme: 'coder-girl', level: 8, xp: 765, isCurrentStudent: false },
  { rank: 3, displayName: 'Bekzod A.', avatarTheme: 'dragon', level: 8, xp: 710, isCurrentStudent: false },
];
const ME: LeaderboardEntry = { rank: 6, displayName: 'Aziza K.', avatarTheme: 'fox', level: 7, xp: 540, isCurrentStudent: true };
const MEDALS: RecentAchievement[] = [
  { code: 'quiz-ace', title: 'Quiz Ace', tier: 'gold', earnedLabel: 'Today' },
  { code: 'streak', title: '5-Day Streak', tier: 'silver', earnedLabel: 'Yesterday' },
];

async function mount<T>(type: new () => T) {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(type);
  await fixture.whenStable();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

describe('formatDuration', () => {
  it('formats minutes as hours and minutes', () => {
    expect(formatDuration(0)).toBe('0m');
    expect(formatDuration(45)).toBe('45m');
    expect(formatDuration(120)).toBe('2h');
    expect(formatDuration(1130)).toBe('18h 50m');
    expect(formatDuration(-5)).toBe('0m');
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
    expect(el.querySelector('.soon')?.textContent).toContain('XP & levels');
    expect(el.textContent).not.toMatch(/sample data|Level \d/);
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
    http.expectOne(DASHBOARD_URL).flush({ error: { code: 'INTERNAL', message: 'Something went wrong.', details: [], requestId: 'r' } }, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    expect(el.querySelector('[role=alert]')?.textContent).toContain('Something went wrong.');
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
  const missions: DailyMission[] = [
    { code: 'complete-lesson', title: 'Complete 1 lesson', progress: 1, target: 1, xpReward: 20 },
    { code: 'pass-quiz', title: 'Pass 1 quiz', progress: 0, target: 1, xpReward: 30 },
    { code: 'earn-xp', title: 'Earn 100 XP', progress: 150, target: 100, xpReward: 25 },
  ];

  @Component({ imports: [DailyMissions], template: `<ck-daily-missions [missions]="missions" />` })
  class Host {
    readonly missions = missions;
  }

  it('counts completed missions and marks them done', async () => {
    const { el } = await mount(Host);
    expect(el.querySelector('ck-badge')?.textContent?.trim()).toBe('2/3 done');
    expect(el.querySelectorAll('.mission.done').length).toBe(2);
    expect(el.querySelector('.mission:not(.done) .title')?.textContent).toBe('Pass 1 quiz');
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
  @Component({ imports: [RecentAchievements], template: `<ck-recent-achievements [items]="items()" />` })
  class Host {
    readonly items = signal<RecentAchievement[]>([]);
  }

  it('shows an encouraging empty state, then the medals', async () => {
    const { fixture, el } = await mount(Host);
    expect(el.querySelector('.empty')?.textContent).toContain('first badge');

    fixture.componentInstance.items.set(MEDALS);
    await fixture.whenStable();
    expect(el.querySelector('.empty')).toBeNull();
    expect(el.querySelectorAll('.medal').length).toBe(MEDALS.length);
    expect(el.querySelector('.medal.tier-gold')).not.toBeNull();
  });
});
