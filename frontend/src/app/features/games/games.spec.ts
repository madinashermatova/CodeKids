import { Translator } from '../../core/i18n/translator';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, input, output } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { apiErrorInterceptor } from '../../core/api/api-error.interceptor';
import { AuthService, SessionUser, authInterceptor } from '../../core/auth';
import '../../layout/student-layout/student-layout';
import { ConvertResult } from './blockly/robo-blocks';
import { RoboWorkspace } from './blockly/robo-workspace';
import type { Level } from './engine/maze-engine';
import { GAMES_URL, LevelView } from './games-api';
import { GamesPage } from './map/games-page';
import { hintFor } from './maze/hints';
import { MazeLevelPage } from './maze/maze-level-page';

// API shapes from docs/API.md "Student — coding games", served by HttpTestingController.
const STUDENT: SessionUser = { id: 's-1', username: 'aziza.k', role: 'STUDENT', displayName: 'Aziza K.' };
const LEVEL1: LevelView = {
  code: 'maze-01', number: 1, title: 'First steps', concept: 'sequence', grid: ['S..G'], startDir: 'E', blocks: ['move'],
  optimalBlocks: 3, goal: 'Help Robo reach the flag.', state: 'OPEN', stars: null, bestBlocks: null,
};
const prog = (n: number): ConvertResult => ({ program: Array.from({ length: n }, () => ({ op: 'move' as const })), loose: 0 });

describe('Robo Maze hints', () => {
  it('explains each outcome in plain words and mentions loose blocks', () => {
    expect(hintFor('crash', 0, TestBed.inject(Translator))).toContain('bumped into a wall');
    expect(hintFor('stopped', 0, TestBed.inject(Translator))).toContain('stopped before the flag');
    expect(hintFor('limit', 0, TestBed.inject(Translator))).toContain('round in circles');
    expect(hintFor('empty', 2, TestBed.inject(Translator))).toContain('2 blocks are not attached');
    expect(hintFor('goal', 0, TestBed.inject(Translator))).toBe('Robo reached the flag!');
  });
});

/** Stands in for the Blockly editor (Blockly itself is covered by robo-blocks.spec). */
@Component({ selector: 'ck-robo-workspace', template: '' })
class FakeWorkspace {
  readonly level = input.required<Level>();
  readonly programChange = output<ConvertResult>();
  reset(): void {}
}

describe('Robo Maze level page', () => {
  async function open(url = '/games/maze/maze-01') {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(withInterceptors([authInterceptor, apiErrorInterceptor])), provideHttpClientTesting()],
    });
    TestBed.overrideComponent(MazeLevelPage, { remove: { imports: [RoboWorkspace] }, add: { imports: [FakeWorkspace] } });
    const http = TestBed.inject(HttpTestingController);
    const login = TestBed.inject(AuthService).login({ username: STUDENT.username, password: 'pw' });
    http.expectOne('/api/v1/auth/login').flush({ data: { accessToken: 't-1', expiresIn: 900, user: STUDENT } });
    await login;
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    const settle = async () => {
      await new Promise((r) => setTimeout(r));
      await harness.fixture.whenStable();
    };
    await settle();
    const el = () => harness.fixture.nativeElement as HTMLElement;
    const page = () => harness.fixture.debugElement.query((d) => d.componentInstance instanceof MazeLevelPage).componentInstance as MazeLevelPage;
    const button = (label: string) => [...el().querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes(label))!;
    return { http, settle, el, page, button };
  }

  /** Feeds a program as if the Blockly editor emitted it (Blockly itself is covered by robo-blocks.spec). */
  const setProgram = (page: MazeLevelPage, p: ConvertResult) => (page as unknown as { onProgram(p: ConvertResult): void }).onProgram(p);

  it('shows the level, steps through a run and sends a solved program to the server', async () => {
    const { http, settle, el, page, button } = await open();
    http.expectOne(`${GAMES_URL}/maze-01`).flush({ data: LEVEL1 });
    await settle();
    expect(el().querySelector('h2')?.textContent).toBe('First steps');
    expect(el().querySelector('ck-maze-view [role=img]')?.getAttribute('aria-label')).toContain('column 1, row 1, facing right');

    setProgram(page(), prog(3));
    await settle();
    expect(el().querySelector('.meta')?.textContent).toContain('3 blocks');
    button('Step').click(); // prepares the run
    for (let i = 0; i < 3; i++) {
      button('Step').click();
      await settle();
    }
    expect(el().querySelector('ck-maze-view [role=img]')?.getAttribute('aria-label')).toContain('column 4');
    const req = http.expectOne({ method: 'POST', url: `${GAMES_URL}/maze-01/runs` });
    expect(req.request.body).toEqual({ program: prog(3).program });
    req.flush({
      data: {
        outcome: 'goal', steps: 3, blocks: 3, stars: 3, firstCompletion: true, best: { stars: 3, bestBlocks: 3 }, nextLevel: 'maze-02',
        rewards: { xpAwarded: 40, items: [], levelBefore: 1, level: { level: 1, totalXp: 40, levelStartXp: 0, nextLevelXp: 100, progress: 0.4 }, missions: [],
          achievements: [{ code: 'FIRST_PROGRAM', title: 'First program', description: 'Solve your first Robo Maze level.', icon: 'puzzle', tier: 'BRONZE', xp: 25 }] },
      },
    });
    await settle();
    const result = el().querySelector('.result')?.textContent ?? '';
    expect(result).toContain('Level solved!');
    expect(result).toContain('+40 XP');
    expect(result).toContain('First program');
    expect(el().querySelector('.result a')?.getAttribute('href')).toBe('/games/maze/maze-02');
    expect(el().querySelectorAll('.stars .on').length).toBe(3);
  });

  it('gives a hint instead of calling the server when Robo does not reach the flag', async () => {
    const { http, settle, el, page, button } = await open();
    http.expectOne(`${GAMES_URL}/maze-01`).flush({ data: LEVEL1 });
    await settle();
    setProgram(page(), prog(2));
    button('Step').click();
    for (let i = 0; i < 2; i++) button('Step').click();
    await settle();
    expect(el().querySelector('.hint')?.textContent).toContain('stopped before the flag');
    http.expectNone(`${GAMES_URL}/maze-01/runs`);
    setProgram(page(), { program: [], loose: 1 });
    button('Run').click();
    await settle();
    expect(el().querySelector('.hint')?.textContent).toContain('snap them under');
  });

  it('shows the engine’s problems for a program it refuses', async () => {
    const { http, settle, el, page, button } = await open();
    http.expectOne(`${GAMES_URL}/maze-01`).flush({ data: LEVEL1 });
    await settle();
    setProgram(page(), { program: [{ op: 'turnLeft' }], loose: 0 });
    button('Run').click();
    await settle();
    expect(el().querySelector('.problems')?.textContent).toContain('not available in this level');
  });

  it('explains a locked level', async () => {
    const { http, settle, el } = await open('/games/maze/maze-05');
    http.expectOne(`${GAMES_URL}/maze-05`).flush({ error: { code: 'LEVEL_LOCKED', message: 'Solve the previous level first.', details: [], requestId: 'r' } }, { status: 403, statusText: 'Forbidden' });
    await settle();
    expect(el().textContent).toContain('This level is still locked');
  });
});

describe('Coding games level map', () => {
  async function open() {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(withInterceptors([authInterceptor, apiErrorInterceptor])), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const login = TestBed.inject(AuthService).login({ username: STUDENT.username, password: 'pw' });
    http.expectOne('/api/v1/auth/login').flush({ data: { accessToken: 't-1', expiresIn: 900, user: STUDENT } });
    await login;
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/games');
    await new Promise((r) => setTimeout(r));
    await harness.fixture.whenStable();
    expect(harness.fixture.debugElement.query((d) => d.componentInstance instanceof GamesPage)).toBeTruthy();
    const settle = async () => {
      await new Promise((r) => setTimeout(r));
      await harness.fixture.whenStable();
    };
    return { http, settle, el: () => harness.fixture.nativeElement as HTMLElement };
  }
  const lv = (n: number, concept: LevelView['concept'], state: LevelView['state'], stars: number | null = null): LevelView =>
    ({ ...LEVEL1, code: `maze-${String(n).padStart(2, '0')}`, number: n, title: `Level ${n} title`, concept, state, stars });

  it('groups levels by concept, shows stars and locks, and links to the next open level', async () => {
    const { http, settle, el } = await open();
    http.expectOne(GAMES_URL).flush({ data: { completed: 2, total: 4, levels: [lv(1, 'sequence', 'COMPLETED', 3), lv(2, 'sequence', 'COMPLETED', 2), lv(3, 'loops', 'OPEN'), lv(4, 'conditions', 'LOCKED')] } });
    await settle();
    expect([...el().querySelectorAll('.group h3')].map((h) => h.textContent)).toEqual(['Steps in order', 'Loops', 'Conditions']);
    expect(el().querySelector('.summary')?.textContent).toContain('2 of 4 levels solved · 5 of 12 stars');
    expect(el().querySelector('.intro a')?.textContent).toContain('Play level 3');
    expect(el().querySelector('.intro a')?.getAttribute('href')).toBe('/games/maze/maze-03');
    const tiles = [...el().querySelectorAll('.tile')];
    expect(tiles.map((t) => t.getAttribute('aria-label'))).toEqual([
      'Level 1, First steps, solved with 3 of 3 stars',
      'Level 2, Round the corner, solved with 2 of 3 stars',
      'Level 3, Left, right, left, open',
      'Level 4, Staircase, locked',
    ]);
    expect(tiles[1].querySelectorAll('.star.on').length).toBe(2);
    expect(tiles[2].classList).toContain('next');
    expect(tiles[3].tagName).toBe('SPAN'); // a locked level is not a link
  });

  it('shows an error with a retry', async () => {
    const { http, settle, el } = await open();
    http.expectOne(GAMES_URL).flush({ error: { code: 'INTERNAL', message: 'Something went wrong.', details: [], requestId: 'r' } }, { status: 500, statusText: 'Server Error' });
    await settle();
    expect(el().querySelector('[role=alert]')?.textContent).toContain('Could not load the levels.');
    (el().querySelector('[role=alert] button') as HTMLButtonElement).click();
    http.expectOne(GAMES_URL).flush({ data: { completed: 0, total: 1, levels: [lv(1, 'sequence', 'OPEN')] } });
    await settle();
    expect(el().querySelector('.intro a')?.textContent).toContain('Start playing');
  });
});
