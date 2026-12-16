import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Button, Card } from '../../../shared/ui';
import { Problem, ProblemNotice } from '../courses/problem-notice';
import { problemList } from '../shared/form-errors';
import { RankingApi, RankingField, RankingSettings } from './ranking-api';

interface FieldDef {
  readonly field: RankingField;
  readonly label: string;
  readonly hint?: string;
  readonly min: number;
  readonly max: number;
}

const MAIN: readonly FieldDef[] = [
  { field: 'weightQuality', label: 'Quiz quality', min: 0, max: 100 },
  { field: 'weightProgress', label: 'Progress', min: 0, max: 100 },
  { field: 'weightConsistency', label: 'Learning days', min: 0, max: 100 },
  { field: 'weightAchievements', label: 'Badges', min: 0, max: 100 },
];
const COURSE: readonly FieldDef[] = [
  { field: 'courseWeightQuality', label: 'Quiz quality', min: 0, max: 100 },
  { field: 'courseWeightProgress', label: 'Progress', min: 0, max: 100 },
  { field: 'courseWeightConsistency', label: 'Learning days', min: 0, max: 100 },
];
const TARGETS: readonly FieldDef[] = [
  { field: 'weeklyLessonTarget', label: 'Lessons for full progress in a week', min: 1, max: 100 },
  { field: 'monthlyLessonTarget', label: 'Lessons for full progress in a month', min: 1, max: 400 },
];
const FACTORS: readonly FieldDef[] = [
  { field: 'factorFirstAttempt', label: 'Passed on the 1st attempt', min: 1, max: 100 },
  { field: 'factorSecondAttempt', label: 'Passed on the 2nd attempt', min: 1, max: 100 },
  { field: 'factorLaterAttempt', label: 'Passed on the 3rd or a later attempt', min: 1, max: 100 },
  { field: 'factorAfterRewatch', label: 'Passed after rewatching the video', min: 1, max: 100 },
];
const ALL = [...MAIN, ...COURSE, ...TARGETS, ...FACTORS];

/**
 * Admin → Ranking settings (P7-1, task 7.6). Shows the sums and the attempt-factor order while
 * typing; the server validates again, audits the change and recomputes the boards at once.
 */
@Component({
  selector: 'ck-ranking-settings-page',
  imports: [Button, Card, ProblemNotice],
  templateUrl: './ranking-settings-page.html',
  styleUrl: './ranking-settings-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RankingSettingsPage {
  private readonly api = inject(RankingApi);
  protected readonly groups = [
    { title: 'Weekly, monthly and all-time boards', hint: 'Weights in %, must add up to 100.', fields: MAIN, sum: 'main' as const },
    { title: 'Course boards', hint: 'No badges part. Weights in %, must add up to 100.', fields: COURSE, sum: 'course' as const },
    { title: 'Progress targets', hint: 'How many lessons count as 100 % progress.', fields: TARGETS, sum: null },
    { title: 'Quiz quality factors', hint: 'How much a passing score counts, in %. More attempts may never count more.', fields: FACTORS, sum: null },
  ];

  protected readonly saved = signal<RankingSettings | null>(null);
  protected readonly values = signal<Record<RankingField, string>>({} as Record<RankingField, string>);
  protected readonly updatedAt = signal<string | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly problem = signal<Problem | null>(null);
  protected readonly message = signal<string | null>(null);

  private readonly numbers = computed(() => Object.fromEntries(ALL.map((d) => [d.field, Number(this.values()[d.field])])) as unknown as RankingSettings);
  protected readonly mainSum = computed(() => MAIN.reduce((s, d) => s + (this.numbers()[d.field] || 0), 0));
  protected readonly courseSum = computed(() => COURSE.reduce((s, d) => s + (this.numbers()[d.field] || 0), 0));
  /** Problems the admin can fix before saving (the server checks the same). */
  protected readonly issues = computed(() => {
    const n = this.numbers();
    const out: string[] = [];
    for (const d of ALL) {
      const v = n[d.field];
      if (!Number.isInteger(v) || v < d.min || v > d.max) out.push(`${d.label}: whole number ${d.min}–${d.max}`);
    }
    if (this.mainSum() !== 100) out.push(`Board weights add up to ${this.mainSum()} %, not 100 %`);
    if (this.courseSum() !== 100) out.push(`Course weights add up to ${this.courseSum()} %, not 100 %`);
    if (!(n.factorFirstAttempt >= n.factorSecondAttempt && n.factorSecondAttempt >= n.factorLaterAttempt && n.factorLaterAttempt >= n.factorAfterRewatch)) {
      out.push('Quality factors must not reward more attempts: 1st ≥ 2nd ≥ later ≥ after rewatch');
    }
    return out;
  });
  protected readonly dirty = computed(() => {
    const s = this.saved();
    return !!s && ALL.some((d) => this.numbers()[d.field] !== s[d.field]);
  });

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loadError.set(null);
    try {
      this.apply(await firstValueFrom(this.api.get()));
    } catch (e) {
      this.loadError.set(problemList(e).message);
    }
  }

  protected set(field: RankingField, value: string): void {
    this.values.update((v) => ({ ...v, [field]: value }));
    this.message.set(null);
  }

  protected reset(): void {
    const s = this.saved();
    if (s) this.values.set(Object.fromEntries(ALL.map((d) => [d.field, String(s[d.field])])) as Record<RankingField, string>);
    this.problem.set(null);
  }

  protected async save(): Promise<void> {
    if (this.issues().length || !this.dirty() || this.busy()) return;
    this.busy.set(true);
    this.problem.set(null);
    try {
      this.apply(await firstValueFrom(this.api.save(this.numbers())));
      this.message.set('Saved. Leaderboards use the new settings now.');
    } catch (e) {
      this.problem.set(problemList(e));
    } finally {
      this.busy.set(false);
    }
  }

  private apply(s: RankingSettings & { readonly updatedAt: string }): void {
    const { updatedAt, ...settings } = s;
    this.saved.set(settings);
    this.updatedAt.set(updatedAt);
    this.reset();
  }
}
