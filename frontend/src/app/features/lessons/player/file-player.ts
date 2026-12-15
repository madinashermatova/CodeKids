import { ChangeDetectionStrategy, Component, ElementRef, effect, input, output, viewChild } from '@angular/core';
import { LessonPlayer, PlayerEvent } from './player-events';

/** MP4_URL lessons: the browser's own <video> with native, accessible controls. */
@Component({
  selector: 'ck-file-player',
  template: `
    <video
      #video
      [src]="src()"
      controls
      preload="metadata"
      playsinline
      controlslist="nodownload"
      [attr.aria-label]="title()"
      (play)="emit('play')"
      (pause)="onPause()"
      (seeked)="emit('seeked')"
      (ended)="emit('ended')"
      (loadedmetadata)="resume()"
    ></video>
  `,
  styles: `
    :host {
      display: block;
    }
    video {
      display: block;
      width: 100%;
      aspect-ratio: 16 / 9;
      border-radius: var(--ck-radius-card);
      background: var(--ck-navy-950);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilePlayer implements LessonPlayer {
  readonly src = input.required<string>();
  readonly title = input.required<string>();
  readonly startAt = input(0);
  readonly playerEvent = output<PlayerEvent>();

  private readonly video = viewChild.required<ElementRef<HTMLVideoElement>>('video');
  private resumed = false;

  constructor() {
    // A new resume point arriving after metadata loaded (progress request was slower).
    effect(() => {
      const at = this.startAt();
      if (at > 0 && !this.resumed && this.video().nativeElement.readyState >= 1) this.resume();
    });
  }

  currentTime(): number {
    return this.video().nativeElement.currentTime;
  }

  protected resume(): void {
    const at = this.startAt();
    if (this.resumed || at <= 0) return;
    this.resumed = true;
    this.video().nativeElement.currentTime = at;
  }

  protected onPause(): void {
    // The element also fires "pause" right before "ended"; report "ended" only once.
    if (!this.video().nativeElement.ended) this.emit('pause');
  }

  protected emit(type: PlayerEvent['type']): void {
    this.playerEvent.emit({ type, position: this.currentTime() });
  }
}
