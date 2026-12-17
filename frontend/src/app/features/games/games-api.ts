import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE, ApiResponse } from '../../core/api/api';
import type { RewardSummary } from '../rewards/rewards-api';
import type { BlockType, Dir, Instr, Level, Outcome } from './engine/maze-engine';

// Shapes of the coding games API (docs/API.md "Student — coding games", task 8.3).

export type LevelState = 'LOCKED' | 'OPEN' | 'COMPLETED';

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
  readonly stars: number | null;
  readonly firstCompletion: boolean;
  readonly best: { readonly stars: number; readonly bestBlocks: number } | null;
  readonly rewards: RewardSummary | null;
  readonly nextLevel: string | null;
}

/** Child-friendly names of the engine's concepts. */
export const CONCEPT_LABEL: Readonly<Record<Level['concept'], string>> = { sequence: 'Steps in order', loops: 'Loops', conditions: 'Conditions' };

export interface LevelsView {
  readonly levels: readonly LevelView[];
  readonly completed: number;
  readonly total: number;
}

export const GAMES_URL = `${API_BASE}/games/maze/levels`;

@Injectable({ providedIn: 'root' })
export class GamesApi {
  private readonly http = inject(HttpClient);

  levels(): Observable<LevelsView> {
    return this.http.get<ApiResponse<LevelsView>>(GAMES_URL).pipe(map((r) => r.data));
  }

  level(code: string): Observable<LevelView> {
    return this.http.get<ApiResponse<LevelView>>(`${GAMES_URL}/${code}`).pipe(map((r) => r.data));
  }

  /** The server replays the program; only a run that reaches the goal is recorded and paid. */
  run(code: string, program: readonly Instr[]): Observable<RunView> {
    return this.http.post<ApiResponse<RunView>>(`${GAMES_URL}/${code}/runs`, { program }).pipe(map((r) => r.data));
  }
}

/** Engine level from the API view (same fields the engine needs). */
export function asLevel(v: LevelView): Level {
  return { code: v.code, title: v.title, concept: v.concept, grid: v.grid, startDir: v.startDir, blocks: v.blocks, optimalBlocks: v.optimalBlocks, goal: v.goal };
}
