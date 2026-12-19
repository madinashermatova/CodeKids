import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivityDay, ActivityView } from '../../activity-api';
import { ActivityHeatmap, heatLevel } from './activity-heatmap';

/** 84 days ending 2026-12-19 (a Saturday), oldest first, with the given days lit. */
function view(lit: Record<string, number>, streaks = { currentStreak: 0, longestStreak: 0 }): ActivityView {
  const end = Date.parse('2026-12-19T00:00:00Z');
  const days: ActivityDay[] = Array.from({ length: 84 }, (_, i) => {
    const date = new Date(end - (83 - i) * 86_400_000).toISOString().slice(0, 10);
    return { date, xp: lit[date] ?? 0, events: lit[date] ? 1 : 0 };
  });
  return { days, ...streaks };
}

async function mount(activity: ActivityView) {
  @Component({ imports: [ActivityHeatmap], template: '<ck-activity-heatmap [activity]="a" />' })
  class Host {
    a = activity;
  }
  const f = TestBed.createComponent(Host);
  await f.whenStable();
  return f.nativeElement as HTMLElement;
}

describe('heatLevel', () => {
  it('is 0 without XP and 1–4 relative to the busiest day', () => {
    expect(heatLevel(0, 50)).toBe(0);
    expect(heatLevel(5, 0)).toBe(0);
    expect(heatLevel(1, 100)).toBe(1);
    expect(heatLevel(50, 100)).toBe(2);
    expect(heatLevel(75, 100)).toBe(3);
    expect(heatLevel(100, 100)).toBe(4);
  });
});

describe('ActivityHeatmap', () => {
  it('draws one square per day, aligned to weekdays, with real XP in the tooltips', async () => {
    const el = await mount(view({ '2026-12-19': 40, '2026-12-18': 10 }, { currentStreak: 2, longestStreak: 5 }));
    const grid = el.querySelector('.grid') as HTMLElement;
    expect(grid.querySelectorAll('.cell:not(.blank)').length).toBe(84);
    // Blank squares before the first day keep every day on its weekday row (Monday = first row).
    const first = new Date('2026-12-19T00:00:00Z').getTime() - 83 * 86_400_000;
    const dow = new Date(first).getUTCDay();
    expect(grid.querySelectorAll('.cell.blank').length).toBe((dow + 6) % 7);
    const today = grid.querySelector('.cell[title="2026-12-19: 40 XP"]');
    expect(today?.getAttribute('data-level')).toBe('4');
    expect(grid.querySelector('.cell[title="2026-12-18: 10 XP"]')?.getAttribute('data-level')).toBe('1');
    expect(el.querySelector('.streak')?.textContent).toContain('2');
    expect(el.querySelector('.sr-only')?.textContent).toContain('2 days');
    expect(el.querySelector('.empty')).toBeNull();
  });

  it('shows a hint, not invented data, when nothing has been earned', async () => {
    const el = await mount(view({}));
    expect(el.querySelectorAll('.grid .cell[data-level="0"]').length).toBe(84);
    expect(el.querySelector('.empty')).not.toBeNull();
  });
});
