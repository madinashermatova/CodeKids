import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, OnDestroy, input, output, viewChild } from '@angular/core';
import * as Blockly from 'blockly/core';
import * as En from 'blockly/msg/en';
import { LIMITS, type Level } from '../engine/maze-engine';
import { ConvertResult, START_STATE, defineRoboBlocks, roboTheme, toProgram, toolboxFor } from './robo-blocks';

/**
 * The Blockly editor for one Robo Maze level (P8-1). Lives only in the lazy games chunk.
 * Emits the engine program after every change; the page runs it locally and the server
 * replays it before any reward.
 */
@Component({
  selector: 'ck-robo-workspace',
  template: `<div #host class="host" role="application" aria-label="Block editor: drag blocks under “when Run is pressed”"></div>`,
  styles: `
    :host { display: block; }
    .host { width: 100%; height: 100%; min-height: 360px; border-radius: var(--ck-radius-card); overflow: hidden; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoboWorkspace implements AfterViewInit, OnDestroy {
  readonly level = input.required<Level>();
  readonly programChange = output<ConvertResult>();

  private readonly host = viewChild.required<ElementRef<HTMLDivElement>>('host');
  private workspace: Blockly.WorkspaceSvg | null = null;

  ngAfterViewInit(): void {
    Blockly.setLocale(En as unknown as { [key: string]: string });
    defineRoboBlocks();
    this.workspace = Blockly.inject(this.host().nativeElement, {
      toolbox: toolboxFor(this.level().blocks),
      theme: roboTheme(),
      renderer: 'thrasos',
      trashcan: true,
      maxBlocks: LIMITS.maxBlocks + 1, // + the start block
      zoom: { controls: true, wheel: false, startScale: 1, maxScale: 2, minScale: 0.6 },
      move: { scrollbars: true, drag: true, wheel: true },
      sounds: false,
    });
    Blockly.serialization.workspaces.load(START_STATE, this.workspace);
    this.workspace.addChangeListener((e) => {
      if (e.isUiEvent) return;
      this.emit();
    });
    this.emit();
  }

  /** Back to just the start block. */
  reset(): void {
    if (!this.workspace) return;
    this.workspace.clear();
    Blockly.serialization.workspaces.load(START_STATE, this.workspace);
    this.emit();
  }

  /** Lights up the block that is running (null clears it). */
  highlight(blockId: string | null): void {
    this.workspace?.highlightBlock(blockId);
  }

  ngOnDestroy(): void {
    this.workspace?.dispose();
    this.workspace = null;
  }

  private emit(): void {
    if (this.workspace) this.programChange.emit(toProgram(this.workspace));
  }
}
