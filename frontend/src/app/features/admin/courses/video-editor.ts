import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { Button } from '../../../shared/ui';
import { formProblem } from '../shared/form-errors';
import { ContentApi, LessonDetail, Playback, VideoProvider } from './content-api';
import { VideoPreview } from './video-player-preview';

/** "12:34" for 754 seconds. */
export function formatDuration(total: number): string {
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return `${h ? h + ':' : ''}${mm}:${String(s).padStart(2, '0')}`;
}

/** Attach, replace or remove a lesson's video (P3-1: YouTube or an MP4 link; the admin enters the length). */
@Component({
  selector: 'ck-video-editor',
  imports: [Button, VideoPreview, DecimalPipe],
  templateUrl: './video-editor.html',
  styleUrl: './video-editor.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VideoEditor {
  private readonly api = inject(ContentApi);
  readonly lesson = input.required<LessonDetail>();
  readonly changed = output<LessonDetail | null>();

  protected readonly locked = computed(() => this.lesson().status === 'PUBLISHED');
  protected readonly editing = signal(false);
  protected readonly confirmRemove = signal(false);
  protected readonly busy = signal(false);
  protected readonly errors = signal<Record<string, string>>({});
  protected readonly message = signal<{ kind: 'success' | 'error'; text: string } | null>(null);

  protected readonly provider = signal<VideoProvider>('YOUTUBE');
  protected readonly url = signal('');
  protected readonly minutes = signal('');
  protected readonly seconds = signal('');
  protected readonly segmentSeconds = signal('10');
  protected readonly coveragePercent = signal('90');
  protected readonly preview = signal<Playback | null>(null);
  protected readonly format = formatDuration;

  constructor() {
    effect(() => {
      const v = this.lesson().video;
      this.editing.set(!v);
      this.fill();
    });
  }

  protected startEditing(): void {
    this.fill();
    this.editing.set(true);
  }

  protected cancel(): void {
    this.fill();
    this.editing.set(false);
  }

  protected setProvider(p: VideoProvider): void {
    this.provider.set(p);
    this.preview.set(null);
    this.errors.set({});
  }

  protected setUrl(value: string): void {
    this.url.set(value);
    this.preview.set(null);
  }

  /** MP4 files report their length: fill it in if the admin has not typed one. */
  protected onDuration(total: number): void {
    if (this.minutes() || this.seconds()) return;
    this.minutes.set(String(Math.floor(total / 60)));
    this.seconds.set(String(total % 60));
  }

  protected async check(): Promise<void> {
    if (!this.url().trim()) {
      this.errors.set({ url: 'Paste a video link first.' });
      return;
    }
    this.busy.set(true);
    this.errors.set({});
    try {
      this.preview.set((await firstValueFrom(this.api.previewVideo(this.provider(), this.url().trim()))).playback);
    } catch (e) {
      this.errors.set({ ...formProblem(e).fields });
      this.preview.set(null);
    } finally {
      this.busy.set(false);
    }
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const durationSeconds = (Number(this.minutes()) || 0) * 60 + (Number(this.seconds()) || 0);
    const local: Record<string, string> = {};
    if (!this.url().trim()) local['url'] = 'Paste a video link.';
    if (!Number.isInteger(durationSeconds) || durationSeconds < 1 || durationSeconds > 21600) local['durationSeconds'] = 'Enter the length (up to 6 hours).';
    if (Object.keys(local).length) {
      this.errors.set(local);
      return;
    }
    this.busy.set(true);
    this.errors.set({});
    this.message.set(null);
    try {
      const updated = await firstValueFrom(
        this.api.setVideo(this.lesson().id, {
          provider: this.provider(),
          url: this.url().trim(),
          durationSeconds,
          segmentSeconds: Number(this.segmentSeconds()),
          requiredCoverage: Number(this.coveragePercent()) / 100,
        }),
      );
      this.message.set({ kind: 'success', text: 'Video saved.' });
      this.changed.emit(updated);
    } catch (e) {
      const p = formProblem(e);
      this.errors.set({ ...p.fields });
      this.message.set({ kind: 'error', text: p.message ?? 'Please fix the highlighted fields.' });
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(): Promise<void> {
    this.busy.set(true);
    this.message.set(null);
    try {
      await firstValueFrom(this.api.removeVideo(this.lesson().id), { defaultValue: null });
      this.confirmRemove.set(false);
      this.message.set({ kind: 'success', text: 'Video removed.' });
      this.changed.emit(null);
    } catch (e) {
      this.message.set({ kind: 'error', text: formProblem(e).message ?? 'Could not remove the video.' });
    } finally {
      this.busy.set(false);
    }
  }

  private fill(): void {
    const v = this.lesson().video;
    this.provider.set(v?.provider ?? 'YOUTUBE');
    this.url.set(v?.providerRef ?? '');
    this.minutes.set(v ? String(Math.floor(v.durationSeconds / 60)) : '');
    this.seconds.set(v ? String(v.durationSeconds % 60) : '');
    this.segmentSeconds.set(String(v?.segmentSeconds ?? 10));
    this.coveragePercent.set(String(Math.round((v?.requiredCoverage ?? 0.9) * 100)));
    this.preview.set(null);
    this.errors.set({});
  }
}
