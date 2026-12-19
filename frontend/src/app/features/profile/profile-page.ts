import { TranslocoPipe } from '@jsverse/transloco';
import { MotionService } from '../../core/theme/motion.service';
import { Translator } from '../../core/i18n/translator';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideBookOpen,
  LucideCheck,
  LucideCircleAlert,
  LucideClock3,
  LucideDynamicIcon,
  LucideFlag,
  LucideListChecks,
  LucideInfo,
  LucidePlay,
} from '@lucide/angular';
import { Subscription } from 'rxjs';
import { AuthApi, CurrentIdentity } from '../../core/auth';
import { Avatar, CK_AVATAR_THEMES, Card, CkAvatarTheme, ProgressBar, StatTile } from '../../shared/ui';
import { CourseCard, LearningApi } from '../courses/learning-api';
import { AchievementMedal } from '../rewards/achievement-medal';
import { LevelCard } from '../rewards/level-card';
import { ProgressApi, StudentProgress } from '../rewards/rewards-api';
import { DashboardApi, DashboardView } from '../student-dashboard/dashboard-api';
import { formatDuration, quizHint } from '../student-dashboard/student-dashboard';

/**
 * Student → My Profile (task 4.7, P4-6). Real data: GET /me, GET /me/dashboard, GET /courses.
 * The student changes only the avatar theme (PUT /me/avatar); names and password are the admin's.
 */
@Component({
  selector: 'ck-profile-page',
  imports: [TranslocoPipe, RouterLink, LucideDynamicIcon, Avatar, Card, ProgressBar, StatTile, LevelCard, AchievementMedal],
  templateUrl: './profile-page.html',
  styleUrl: './profile-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfilePage {
  private readonly i18n = inject(Translator);
  private readonly auth = inject(AuthApi);
  private readonly identityService = inject(CurrentIdentity);
  private readonly dashboardApi = inject(DashboardApi);
  private readonly progressApi = inject(ProgressApi);
  private readonly learning = inject(LearningApi);
  protected readonly motion = inject(MotionService);

  protected readonly themes = CK_AVATAR_THEMES;
  protected readonly icons = {
    lessons: LucideBookOpen,
    videos: LucidePlay,
    time: LucideClock3,
    courses: LucideFlag,
    quizzes: LucideListChecks,
    info: LucideInfo,
    check: LucideCheck,
    alert: LucideCircleAlert,
  };

  protected readonly identity = this.identityService.identity;
  protected readonly me = this.identityService.me;
  protected readonly stats = signal<DashboardView['stats'] | null>(null);
  protected readonly courses = signal<CourseCard[] | null>(null);
  protected readonly loadError = signal(false);

  /** Theme being saved; the picker shows it at once and rolls back if the server refuses. */
  protected readonly saving = signal<CkAvatarTheme | null>(null);
  protected readonly saveError = signal<string | null>(null);
  protected readonly saved = signal(false);
  protected readonly selected = computed(() => this.saving() ?? this.identity().avatarTheme);

  protected readonly fullName = computed(() => {
    const p = this.me()?.profile;
    return p ? `${p.firstName} ${p.lastName}` : null;
  });
  protected readonly started = computed(() => (this.courses() ?? []).filter((c) => c.started));
  protected readonly watchTime = computed(() => formatDuration(this.stats()?.watchMinutes ?? 0, this.i18n));
  protected quizHint(stats: Parameters<typeof quizHint>[0]): string {
    return quizHint(stats, this.i18n);
  }
  protected readonly progress = signal<StudentProgress | null>(null);
  protected readonly progressError = signal(false);
  protected readonly earned = computed(() => (this.progress()?.achievements ?? []).filter((a) => a.earnedAt));

  private readonly subs = new Subscription();

  constructor() {
    this.subs.add(this.dashboardApi.get().subscribe({ next: (d) => this.stats.set(d.stats), error: () => this.loadError.set(true) }));
    this.subs.add(this.progressApi.get().subscribe({ next: (p) => this.progress.set(p), error: () => this.progressError.set(true) }));
    this.subs.add(this.learning.catalog().subscribe({ next: (c) => this.courses.set(c), error: () => this.loadError.set(true) }));
    inject(DestroyRef).onDestroy(() => this.subs.unsubscribe());
  }

  protected choose(theme: CkAvatarTheme): void {
    if (this.saving() || theme === this.identity().avatarTheme) return;
    this.saving.set(theme);
    this.saveError.set(null);
    this.saved.set(false);
    this.subs.add(
      this.auth.setAvatar(theme).subscribe({
        next: (me) => {
          this.identityService.me.set(me);
          this.saving.set(null);
          this.saved.set(true);
        },
        error: (e: unknown) => {
          this.saving.set(null);
          this.saveError.set(this.i18n.error(e, 'profile.saveFailed'));
        },
      }),
    );
  }
}
