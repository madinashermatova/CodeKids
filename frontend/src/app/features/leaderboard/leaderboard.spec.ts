import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LeaderboardPage } from './leaderboard-page';
import { mockLeaderboard } from './mock/leaderboard.mock';

describe('mockLeaderboard', () => {
  it('ranks by XP for the period with sequential ranks', () => {
    const r = mockLeaderboard({ period: 'weekly', courseCode: null });
    expect(r.entries.map((e) => e.rank)).toEqual(r.entries.map((_, i) => i + 1));
    for (let i = 1; i < r.entries.length; i++) {
      expect(r.entries[i - 1].xp).toBeGreaterThanOrEqual(r.entries[i].xp);
    }
    expect(r.entries[0].displayName).toBe('Timur R.');
  });

  it('breaks XP ties by level, then by name', () => {
    const r = mockLeaderboard({ period: 'weekly', courseCode: 'python' });
    // Malika S. and Bekzod A. both have 300 XP and level 8 → alphabetical.
    expect(r.entries[1].displayName).toBe('Bekzod A.');
    expect(r.entries[2].displayName).toBe('Malika S.');
  });

  it('leaves out students with no XP in the period', () => {
    const r = mockLeaderboard({ period: 'weekly', courseCode: null });
    expect(r.participantCount).toBe(17);
    expect(r.entries.every((e) => e.xp > 0)).toBe(true);
    expect(mockLeaderboard({ period: 'weekly', courseCode: 'web' }).participantCount).toBe(0);
  });

  it('reports the current student and the student right above them', () => {
    const r = mockLeaderboard({ period: 'overall', courseCode: null });
    expect(r.currentStudent?.rank).toBe(12);
    expect(r.nextAbove?.rank).toBe(11);
    expect(r.entries.some((e) => e.isCurrentStudent)).toBe(false);
  });

  it('exposes only public fields', () => {
    const r = mockLeaderboard({ period: 'overall', courseCode: null });
    const allowed = ['rank', 'displayName', 'avatarTheme', 'level', 'xp', 'achievementCount', 'isCurrentStudent'];
    for (const e of r.entries) expect(Object.keys(e).sort()).toEqual([...allowed].sort());
  });
});

describe('LeaderboardPage', () => {
  async function setup() {
    TestBed.configureTestingModule({ imports: [LeaderboardPage], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(LeaderboardPage);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('shows the podium, rankings and the current student position (weekly)', async () => {
    const { el } = await setup();
    expect(el.querySelectorAll('.place').length).toBe(3);
    expect(el.querySelectorAll('li[ckLeaderboardRow]').length).toBe(7);
    expect(el.querySelector('li[ckLeaderboardRow].me')?.getAttribute('data-rank')).toBe('6');
    expect(el.querySelector('.hint')?.textContent).toContain('Earn 51 XP to pass Jasur M.');
  });

  it('appends the current student below the list when outside the top 10', async () => {
    const { fixture, el } = await setup();
    const allTime = [...el.querySelectorAll<HTMLLabelElement>('.seg')].find((l) => l.textContent?.includes('All time'))!;
    allTime.querySelector('input')!.click();
    await fixture.whenStable();
    expect(el.querySelector('.gap')).not.toBeNull();
    expect(el.querySelector('li[ckLeaderboardRow].me')?.getAttribute('data-rank')).toBe('12');
  });

  it('shows an empty state when nobody has XP for the filter', async () => {
    const { fixture, el } = await setup();
    const select = el.querySelector('select')!;
    select.value = 'web';
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(el.textContent).toContain('No one is on this board yet');
    expect(el.querySelectorAll('li[ckLeaderboardRow]').length).toBe(0);
  });
});
