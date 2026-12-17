import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../common/app-exception';
import { PrismaService } from '../database/prisma.service';
import { GamificationService, RewardSummary } from '../gamification/gamification.service';
import { XP } from '../gamification/xp-rules';
import { Clock } from '../learning/clock';
import { BlockType, Dir, Level, Outcome, checkProgram, runProgram, starsFor } from './maze-engine';
import { MAZE_LEVELS } from './maze-levels';

export type LevelState = 'LOCKED' | 'OPEN' | 'COMPLETED';

/** A level as the student sees it: the public definition plus their own progress. */
export interface LevelView {
  readonly code: string;
  readonly number: number;
  readonly title: string;
  readonly concept: Level['concept'];
  readonly grid: readonly string[];
  readonly startDir: Dir;
  readonly blocks: readonly BlockType[];
  readonly optimalBlocks: number;
  readonly goal: string;
  readonly state: LevelState;
  readonly stars: number | null;
  readonly bestBlocks: number | null;
}

export interface RunView {
  readonly outcome: Outcome;
  readonly steps: number;
  readonly blocks: number;
  /** Stars for this run (goal only). */
  readonly stars: number | null;
  /** First time this level was solved — pays XP once (P8-5). */
  readonly firstCompletion: boolean;
  /** The student's best result after this run (goal only). */
  readonly best: { readonly stars: number; readonly bestBlocks: number } | null;
  /** XP and badges this run earned; null unless the goal was reached. */
  readonly rewards: RewardSummary | null;
  readonly nextLevel: string | null;
}

const notFound = () => new AppException('NOT_FOUND', 'Level not found.', HttpStatus.NOT_FOUND);
const locked = () => new AppException('LEVEL_LOCKED', 'Solve the previous level first.', HttpStatus.FORBIDDEN);

/**
 * Robo Maze (Phase 8, P8-2…P8-5). The server never trusts a client "I solved it": it checks
 * the submitted JSON program and replays it with the same engine the browser uses. Only a
 * replay that reaches the goal is recorded and pays (once, through the XP ledger).
 */
@Injectable()
export class GamesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gamification: GamificationService,
    private readonly clock: Clock,
  ) {}

  async levels(studentId: string): Promise<{ levels: LevelView[]; completed: number; total: number }> {
    const progress = await this.progressOf(studentId);
    const levels = MAZE_LEVELS.map((l, i) => this.view(l, i, progress));
    return { levels, completed: levels.filter((l) => l.state === 'COMPLETED').length, total: levels.length };
  }

  async level(studentId: string, code: string): Promise<LevelView> {
    const index = MAZE_LEVELS.findIndex((l) => l.code === code);
    if (index < 0) throw notFound();
    const view = this.view(MAZE_LEVELS[index], index, await this.progressOf(studentId));
    if (view.state === 'LOCKED') throw locked();
    return view;
  }

  async run(studentId: string, code: string, program: unknown): Promise<RunView> {
    const index = MAZE_LEVELS.findIndex((l) => l.code === code);
    if (index < 0) throw notFound();
    const level = MAZE_LEVELS[index];
    const checked = checkProgram(program, level);
    if (!checked.ok) {
      throw new AppException('VALIDATION_ERROR', 'This program cannot run.', HttpStatus.BAD_REQUEST, checked.problems.map((p) => ({ field: 'program', issue: p.text })));
    }
    const result = runProgram(checked.program, level);
    const nextLevel = MAZE_LEVELS[index + 1]?.code ?? null;
    const base = { outcome: result.outcome, steps: result.steps, blocks: checked.blocks, nextLevel };

    return this.prisma.$transaction(async (tx) => {
      // The profile lock serialises this student's runs, so "first completion" is decided once.
      const before = await this.gamification.lockStudent(tx, studentId);
      if (index > 0) {
        const prev = await tx.gameLevelProgress.findUnique({ where: { studentId_levelCode: { studentId, levelCode: MAZE_LEVELS[index - 1].code } } });
        if (!prev) throw locked();
      }
      if (result.outcome !== 'goal') return { ...base, stars: null, firstCompletion: false, best: null, rewards: null };

      const stars = starsFor(checked.blocks, level);
      const now = this.clock.now();
      const existing = await tx.gameLevelProgress.findUnique({ where: { studentId_levelCode: { studentId, levelCode: code } } });
      let best: { stars: number; bestBlocks: number };
      if (!existing) {
        await tx.gameLevelProgress.create({ data: { studentId, levelCode: code, completedAt: now, bestBlocks: checked.blocks, stars } });
        best = { stars, bestBlocks: checked.blocks };
      } else if (checked.blocks < existing.bestBlocks) {
        await tx.gameLevelProgress.update({ where: { studentId_levelCode: { studentId, levelCode: code } }, data: { bestBlocks: checked.blocks, stars: Math.max(stars, existing.stars) } });
        best = { stars: Math.max(stars, existing.stars), bestBlocks: checked.blocks };
      } else {
        best = { stars: existing.stars, bestBlocks: existing.bestBlocks };
      }
      const rewards = await this.gamification.afterEvent(tx, studentId, before, [], [{ source: 'GAME', sourceId: code, amount: XP.GAME }], now);
      return { ...base, stars, firstCompletion: !existing, best, rewards };
    });
  }

  private async progressOf(studentId: string) {
    const rows = await this.prisma.gameLevelProgress.findMany({ where: { studentId }, select: { levelCode: true, stars: true, bestBlocks: true } });
    return new Map(rows.map((r) => [r.levelCode, r]));
  }

  private view(l: Level, index: number, progress: Map<string, { stars: number; bestBlocks: number }>): LevelView {
    const mine = progress.get(l.code);
    const prevDone = index === 0 || progress.has(MAZE_LEVELS[index - 1].code);
    const state: LevelState = mine ? 'COMPLETED' : prevDone ? 'OPEN' : 'LOCKED';
    return {
      code: l.code,
      number: index + 1,
      title: l.title,
      concept: l.concept,
      grid: l.grid,
      startDir: l.startDir,
      blocks: l.blocks,
      optimalBlocks: l.optimalBlocks,
      goal: l.goal,
      state,
      stars: mine?.stars ?? null,
      bestBlocks: mine?.bestBlocks ?? null,
    };
  }
}
