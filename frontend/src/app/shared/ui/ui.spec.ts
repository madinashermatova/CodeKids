import { Component, Type, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { LucideTrophy } from '@lucide/angular';
import { Avatar, Badge, Button, Card, ProgressBar, StatTile } from './index';

async function render<T>(component: Type<T>) {
  const fixture = TestBed.createComponent(component);
  await fixture.whenStable();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

describe('shared/ui', () => {
  describe('Button', () => {
    @Component({
      imports: [Button],
      template: `
        <button ckButton>Default</button>
        <a ckButton variant="secondary" size="lg" block href="#">Link</a>
      `,
    })
    class Host {}

    it('keeps native elements and applies variant/size classes', async () => {
      const { el } = await render(Host);
      const btn = el.querySelector('button')!;
      const link = el.querySelector('a')!;
      expect(btn.classList).toContain('ck-button');
      expect(btn.classList).toContain('variant-primary');
      expect(btn.classList).toContain('size-md');
      expect(link.classList).toContain('variant-secondary');
      expect(link.classList).toContain('size-lg');
      expect(link.classList).toContain('block');
    });
  });

  describe('Card', () => {
    @Component({
      imports: [Card],
      template: `<ck-card padding="lg" interactive>Body</ck-card>`,
    })
    class Host {}

    it('projects content and applies padding/interactive classes', async () => {
      const { el } = await render(Host);
      const card = el.querySelector('ck-card')!;
      expect(card.textContent).toContain('Body');
      expect(card.classList).toContain('pad-lg');
      expect(card.classList).toContain('interactive');
    });
  });

  describe('ProgressBar', () => {
    @Component({
      imports: [ProgressBar],
      template: `<ck-progress-bar [value]="value()" [max]="200" label="Course progress" />`,
    })
    class Host {
      readonly value = signal(50);
    }

    it('exposes progressbar semantics and width', async () => {
      const { fixture, el } = await render(Host);
      const bar = el.querySelector('ck-progress-bar')!;
      expect(bar.getAttribute('role')).toBe('progressbar');
      expect(bar.getAttribute('aria-label')).toBe('Course progress');
      expect(bar.getAttribute('aria-valuemax')).toBe('200');
      expect(bar.getAttribute('aria-valuenow')).toBe('50');
      expect((bar.querySelector('.fill') as HTMLElement).style.width).toBe('25%');

      fixture.componentInstance.value.set(999);
      await fixture.whenStable();
      expect(bar.getAttribute('aria-valuenow')).toBe('200');

      fixture.componentInstance.value.set(-5);
      await fixture.whenStable();
      expect(bar.getAttribute('aria-valuenow')).toBe('0');

      fixture.componentInstance.value.set(Number.NaN);
      await fixture.whenStable();
      expect(bar.getAttribute('aria-valuenow')).toBe('0');
    });
  });

  describe('Badge', () => {
    @Component({ imports: [Badge], template: `<ck-badge tone="success">Passed</ck-badge>` })
    class Host {}

    it('renders text with tone class', async () => {
      const { el } = await render(Host);
      const badge = el.querySelector('ck-badge')!;
      expect(badge.textContent?.trim()).toBe('Passed');
      expect(badge.classList).toContain('tone-success');
    });
  });

  describe('Avatar', () => {
    @Component({
      imports: [Avatar],
      template: `
        <ck-avatar class="a" name="Aziza" theme="fox" [level]="7" size="lg" />
        <ck-avatar class="b" name="Timur" />
      `,
    })
    class Host {}

    it('has an accessible label, theme class and optional level', async () => {
      const { el } = await render(Host);
      const a = el.querySelector('ck-avatar.a')!;
      const b = el.querySelector('ck-avatar.b')!;
      expect(a.getAttribute('role')).toBe('img');
      expect(a.getAttribute('aria-label')).toBe('Aziza avatar, level 7');
      expect(a.classList).toContain('theme-fox');
      expect(a.querySelector('.level')?.textContent?.trim()).toBe('7');
      expect(a.querySelector('svg')).not.toBeNull();
      expect(b.getAttribute('aria-label')).toBe('Timur avatar');
      expect(b.querySelector('.level')).toBeNull();
    });
  });

  describe('StatTile', () => {
    @Component({
      imports: [StatTile],
      template: `<ck-stat-tile [icon]="icon" label="Total XP" [value]="1250" hint="+80 today" tone="reward" />`,
    })
    class Host {
      readonly icon = LucideTrophy;
    }

    it('renders label, value, hint and a decorative icon', async () => {
      const { el } = await render(Host);
      const tile = el.querySelector('ck-stat-tile')!;
      expect(tile.querySelector('.label')?.textContent).toBe('Total XP');
      expect(tile.querySelector('.value')?.textContent).toBe('1250');
      expect(tile.querySelector('.hint')?.textContent).toBe('+80 today');
      expect(tile.querySelector('.well')?.getAttribute('aria-hidden')).toBe('true');
      expect(tile.classList).toContain('tone-reward');
    });
  });
});
