import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, input, output, signal, viewChild } from '@angular/core';
import { LessonPlayer, PlayerEvent } from './player-events';
import { YtPlayer, loadYoutubeApi, youtubeIdFrom } from './youtube-api';

/** Position checks between state changes, to notice seeks (the API has no seek event). */
const POLL_MS = 1000;
/** A jump bigger than this between polls is treated as a seek. */
const SEEK_JUMP_S = 3;

/** YOUTUBE lessons: the official player via youtube-nocookie.com (P3-1, P4-5). */
@Component({
  selector: 'ck-youtube-player',
  template: `
    <div class="frame"><div #host></div></div>
    @if (failed()) {
      <p class="ck-notice error" role="alert">
        The YouTube player could not load. A browser extension may be blocking it — allow
        youtube.com for this site or try another browser.
      </p>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--ck-space-3);
    }
    .frame {
      aspect-ratio: 16 / 9;
      overflow: hidden;
      border-radius: var(--ck-radius-card);
      background: var(--ck-navy-950);
    }
    .frame :is(div, iframe) {
      width: 100%;
      height: 100%;
      border: 0;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class YoutubePlayer implements LessonPlayer {
  readonly src = input.required<string>();
  readonly title = input.required<string>();
  readonly startAt = input(0);
  readonly playerEvent = output<PlayerEvent>();

  protected readonly failed = signal(false);
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private player: YtPlayer | null = null;
  private poll: ReturnType<typeof setInterval> | null = null;
  private last = 0;
  private destroyed = false;

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const id = youtubeIdFrom(this.src());
      if (!id) {
        this.failed.set(true);
        return;
      }
      loadYoutubeApi().then(
        (YT) => {
          if (this.destroyed) return;
          this.player = new YT.Player(this.host().nativeElement, {
            host: 'https://www.youtube-nocookie.com',
            videoId: id,
            width: '100%',
            height: '100%',
            playerVars: { rel: 0, playsinline: 1, modestbranding: 1, start: Math.floor(this.startAt()) },
            events: {
              onReady: () => this.labelFrame(),
              onStateChange: (e) => this.onState(e.data, YT.PlayerState),
              onError: () => this.failed.set(true),
            },
          });
        },
        () => this.failed.set(true),
      );
    });
    destroyRef.onDestroy(() => {
      this.destroyed = true;
      this.stopPoll();
      this.player?.destroy();
    });
  }

  currentTime(): number {
    return this.player?.getCurrentTime() ?? 0;
  }

  private labelFrame(): void {
    this.host().nativeElement.closest('.frame')?.querySelector('iframe')?.setAttribute('title', this.title());
  }

  private onState(state: number, S: { ENDED: number; PLAYING: number; PAUSED: number }): void {
    const position = this.currentTime();
    if (state === S.PLAYING) {
      this.emit('play', position);
      this.startPoll();
    } else if (state === S.PAUSED) {
      this.stopPoll();
      this.emit('pause', position);
    } else if (state === S.ENDED) {
      this.stopPoll();
      this.emit('ended', position);
    }
  }

  private startPoll(): void {
    this.stopPoll();
    this.last = this.currentTime();
    this.poll = setInterval(() => {
      const now = this.currentTime();
      const expected = this.last + POLL_MS / 1000;
      if (Math.abs(now - expected) > SEEK_JUMP_S) this.emit('seeked', now);
      this.last = now;
    }, POLL_MS);
  }

  private stopPoll(): void {
    if (this.poll !== null) clearInterval(this.poll);
    this.poll = null;
  }

  private emit(type: PlayerEvent['type'], position: number): void {
    this.last = position;
    this.playerEvent.emit({ type, position });
  }
}
