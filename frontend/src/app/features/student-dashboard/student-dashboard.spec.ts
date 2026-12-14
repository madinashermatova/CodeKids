import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LeaderboardEntry } from '../leaderboard/models/leaderboard.models';
import { DailyMissions } from './components/daily-missions/daily-missions';
import { DashboardHero } from './components/dashboard-hero/dashboard-hero';
import { LeaderboardPreview } from './components/leaderboard-preview/leaderboard-preview';
import { RecentAchievements } from './components/recent-achievements/recent-achievements';
import { WeeklyActivity } from './components/weekly-activity/weekly-activity';
import { MOCK_DASHBOARD } from './mock/dashboard.mock';
import { DailyMission, DashboardStudent, DayActivity, RecentAchievement } from './models/dashboard.models';
import { StudentDashboard, formatDuration } from './student-dashboard';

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
  it('renders every dashboard section', async () => {
    const { el } = await mount(StudentDashboard);
    for (const selector of [
      'ck-dashboard-hero',
      'ck-continue-learning',
      '.stats',
      'ck-weekly-activity',
      'ck-daily-missions',
      'ck-leaderboard-preview',
      'ck-recent-achievements',
      'ck-games-promo',
    ]) {
      expect(el.querySelector(selector), selector).not.toBeNull();
    }
    expect(el.querySelector('.prototype-note')?.textContent).toContain('sample data');
    expect(el.querySelectorAll('.stats ck-stat-tile').length).toBe(4);
  });

  it('links the continue button to the lesson', async () => {
    const { el } = await mount(StudentDashboard);
    const link = el.querySelector<HTMLAnchorElement>('ck-continue-learning a[ckButton]');
    expect(link?.getAttribute('href')).toBe(MOCK_DASHBOARD.continueLearning.lessonPath);
  });
});

describe('DashboardHero', () => {
  const student: DashboardStudent = {
    ...MOCK_DASHBOARD.student,
    xp: 2400,
    levelStartXp: 1800,
    nextLevelXp: 3000,
  };

  @Component({
    imports: [DashboardHero],
    template: `<ck-dashboard-hero [student]="student" [now]="now()" />`,
  })
  class Host {
    readonly student = student;
    readonly now = signal(new Date(2026, 0, 1, 9, 0));
  }

  it('greets by time of day and shows progress inside the current level', async () => {
    const { fixture, el } = await mount(Host);
    expect(el.querySelector('h2')?.textContent).toContain('Good morning, Aziza');
    // (2400 - 1800) / (3000 - 1800) = 50%
    expect(el.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow')).toBe('50');
    expect(el.querySelector('.sub')?.textContent).toContain('600 XP away from Level 8');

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
  const top: LeaderboardEntry[] = MOCK_DASHBOARD.leaderboard.top.slice();
  const me = MOCK_DASHBOARD.leaderboard.currentStudent!;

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

    fixture.componentInstance.items.set(MOCK_DASHBOARD.achievements.slice());
    await fixture.whenStable();
    expect(el.querySelector('.empty')).toBeNull();
    expect(el.querySelectorAll('.medal').length).toBe(MOCK_DASHBOARD.achievements.length);
    expect(el.querySelector('.medal.tier-gold')).not.toBeNull();
  });
});
