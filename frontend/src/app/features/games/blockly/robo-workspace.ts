import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, OnDestroy, inject, input, output, viewChild, effect, untracked } from '@angular/core';
import { ThemeService } from '../../../core/theme/theme.service';
import * as Blockly from 'blockly/core';
import { Translator } from '../../../core/i18n/translator';
import { LanguageService } from '../../../core/i18n/language.service';
import type { Language } from '../../../core/i18n/languages';
import { LIMITS, type Level } from '../engine/maze-engine';
import { ConvertResult, START_STATE, defineRoboBlocks, setBlockTranslator, roboTheme, toProgram, toolboxFor } from './robo-blocks';

/**
 * The Blockly editor for one Robo Maze level (P8-1). Lives only in the lazy games chunk.
 * Emits the engine program after every change; the page runs it locally and the server
 * replays it before any reward.
 */
@Component({
  selector: 'ck-robo-workspace',
  template: `<div #host class="host" role="application" [attr.aria-label]="i18n.t('maze.editorLabel')"></div>`,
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

  protected readonly i18n = inject(Translator);
  private readonly language = inject(LanguageService);
  private readonly theme = inject(ThemeService);

  constructor() {
    // Light/dark switch: the editor's colours are read from the tokens, so build the theme again.
    effect(() => {
      this.theme.current();
      untracked(() => this.workspace?.setTheme(roboTheme()));
    });
  }

  async ngAfterViewInit(): Promise<void> {
    // Blockly's own texts (trash can, zoom, context menu) come in the active language; English is the fallback.
    Blockly.setLocale(await blocklyMessages(this.language.current()));
    if (!this.host().nativeElement.isConnected) return;
    setBlockTranslator((key) => this.i18n.t(key));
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

type Messages = { [key: string]: string };

/** Blockly's built-in UI texts for a language (separate lazy chunks, loaded only when needed). */
async function blocklyMessages(language: Language): Promise<Messages> {
  const module =
    language === 'uz' ? await import('blockly/msg/uz') : language === 'ru' ? await import('blockly/msg/ru') : await import('blockly/msg/en');
  return module as unknown as Messages;
}
