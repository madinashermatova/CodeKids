import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Playback } from './content-api';

const EMBED_PREFIX = 'https://www.youtube-nocookie.com/embed/';

/** Shows a video the way students will get it. Only trusted embed hosts become iframes. */
@Component({
  selector: 'ck-video-preview',
  template: `
    @if (playback().kind === 'file') {
      <video [src]="playback().src" controls preload="metadata" (loadedmetadata)="onMetadata($event)">
        Your browser cannot play this video.
      </video>
    } @else if (embedUrl(); as url) {
      <iframe [src]="url" title="Video preview" loading="lazy" referrerpolicy="strict-origin-when-cross-origin"
        allow="encrypted-media; picture-in-picture; fullscreen"></iframe>
    } @else {
      <p class="ck-muted">This video host is not allowed.</p>
    }
  `,
  styles: `
    :host { display: block; }
    video, iframe { display: block; width: 100%; aspect-ratio: 16 / 9; border: 0; border-radius: var(--ck-radius-control); background: var(--ck-color-ink); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VideoPreview {
  private readonly sanitizer = inject(DomSanitizer);
  readonly playback = input.required<Playback>();
  /** Duration read from an MP4 file, in whole seconds. */
  readonly duration = output<number>();

  protected readonly embedUrl = computed<SafeResourceUrl | null>(() => {
    const src = this.playback().src;
    // The server builds this URL; re-check the host before trusting it as a frame source.
    return src.startsWith(EMBED_PREFIX) ? this.sanitizer.bypassSecurityTrustResourceUrl(src) : null;
  });

  protected onMetadata(event: Event): void {
    const seconds = (event.target as HTMLVideoElement).duration;
    if (Number.isFinite(seconds) && seconds > 0) this.duration.emit(Math.round(seconds));
  }
}
