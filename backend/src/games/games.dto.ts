import { IsArray } from 'class-validator';

/** POST /games/maze/levels/:code/runs. The program's structure is checked by the engine (checkProgram). */
export class RunProgramDto {
  @IsArray()
  program!: unknown[];
}
