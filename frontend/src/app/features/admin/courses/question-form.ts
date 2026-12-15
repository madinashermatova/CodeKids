import { ChangeDetectionStrategy, Component, OnInit, computed, input, output, signal } from '@angular/core';
import { LucideDynamicIcon, LucidePlus, LucideX } from '@lucide/angular';
import { Button } from '../../../shared/ui';
import { AdminQuestion, CODE_LANGUAGES, CodeLanguage, MAX_OPTIONS, NEEDS_CODE, QUESTION_TYPES, QuestionInput, QuestionType } from './quiz-api';

interface OptionDraft {
  readonly key: number;
  readonly text: string;
  readonly isCorrect: boolean;
}

let nextKey = 1;
const opt = (text = '', isCorrect = false): OptionDraft => ({ key: nextKey++, text, isCorrect });

/**
 * Create or edit one question with its options. Mirrors the server's per-type rules for quick
 * feedback; the server checks them again and its answer is shown per field.
 */
@Component({
  selector: 'ck-question-form',
  imports: [Button, LucideDynamicIcon],
  templateUrl: './question-form.html',
  styleUrl: './question-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuestionForm implements OnInit {
  readonly initial = input<AdminQuestion | null>(null);
  readonly busy = input(false);
  readonly serverErrors = input<Readonly<Record<string, readonly string[]>>>({});
  readonly submitted = output<QuestionInput>();
  readonly cancelled = output<void>();

  protected readonly types = QUESTION_TYPES;
  protected readonly languages = CODE_LANGUAGES;
  protected readonly icons = { add: LucidePlus, remove: LucideX };
  protected readonly maxOptions = MAX_OPTIONS;
  protected readonly uid = `qf-${nextKey++}`;

  protected readonly type = signal<QuestionType>('SINGLE_CHOICE');
  protected readonly prompt = signal('');
  protected readonly code = signal('');
  protected readonly language = signal<CodeLanguage | ''>('');
  protected readonly imageUrl = signal('');
  protected readonly imageAlt = signal('');
  protected readonly explanation = signal('');
  protected readonly points = signal('1');
  protected readonly options = signal<readonly OptionDraft[]>([opt(), opt()]);
  protected readonly showErrors = signal(false);

  protected readonly single = computed(() => this.type() !== 'MULTIPLE_CHOICE');
  protected readonly fixedOptions = computed(() => this.type() === 'TRUE_FALSE');
  protected readonly needsCode = computed(() => NEEDS_CODE.has(this.type()));
  protected readonly hint = computed(() => QUESTION_TYPES.find((t) => t.value === this.type())?.hint ?? '');

  /** Local problems by field, same names as the API's error details. */
  protected readonly localErrors = computed(() => {
    const e: Record<string, string[]> = {};
    const add = (f: string, m: string) => (e[f] ??= []).push(m);
    if (!this.prompt().trim()) add('prompt', 'Write the question.');
    if (this.needsCode() && !this.code().trim()) add('codeSnippet', 'This question type needs the code to read.');
    const correct = this.options().filter((o) => o.isCorrect).length;
    if (this.single() && correct !== 1) add('options', 'Mark exactly one option as correct.');
    if (!this.single() && correct === 0) add('options', 'Mark at least one option as correct.');
    const seen = new Set<string>();
    this.options().forEach((o, i) => {
      const t = o.text.trim().replace(/\s+/g, ' ').toLowerCase();
      if (!t) add(`options.${i}.text`, 'Write this option or remove it.');
      else if (seen.has(t)) add(`options.${i}.text`, 'Repeats another option.');
      seen.add(t);
    });
    if (this.imageUrl().trim() && !/^https:\/\/\S+$/.test(this.imageUrl().trim())) add('imageUrl', 'Use an https:// address.');
    if (this.imageUrl().trim() && !this.imageAlt().trim()) add('imageAlt', 'Describe the image for students who cannot see it.');
    const p = Number(this.points());
    if (!Number.isInteger(p) || p < 1 || p > 10) add('points', 'Use 1–10 points.');
    return e;
  });

  ngOnInit(): void {
    this.fill(this.initial());
  }

  protected errors(field: string): readonly string[] {
    const local = this.showErrors() ? (this.localErrors()[field] ?? []) : [];
    return local.length ? local : (this.serverErrors()[field] ?? []);
  }

  protected setType(t: QuestionType): void {
    this.type.set(t);
    if (t === 'TRUE_FALSE') {
      const correctFirst = this.options()[0]?.isCorrect ?? true;
      this.options.set([opt('True', correctFirst), opt('False', !correctFirst)]);
    } else if (this.single() && this.options().filter((o) => o.isCorrect).length > 1) {
      // Keep only the first right answer when going back to one-answer types.
      let kept = false;
      this.options.update((os) => os.map((o) => (o.isCorrect && !kept ? ((kept = true), o) : { ...o, isCorrect: false })));
    }
  }

  protected setOptionText(key: number, text: string): void {
    this.options.update((os) => os.map((o) => (o.key === key ? { ...o, text } : o)));
  }

  protected toggleCorrect(key: number, on: boolean): void {
    this.options.update((os) =>
      os.map((o) => (o.key === key ? { ...o, isCorrect: on } : this.single() && on ? { ...o, isCorrect: false } : o)),
    );
  }

  protected addOption(): void {
    if (this.options().length < MAX_OPTIONS) this.options.update((os) => [...os, opt()]);
  }

  protected removeOption(key: number): void {
    if (this.options().length > 2) this.options.update((os) => os.filter((o) => o.key !== key));
  }

  protected submit(event: Event): void {
    event.preventDefault();
    this.showErrors.set(true);
    if (Object.keys(this.localErrors()).length) return;
    const code = this.code().replace(/\s+$/, '');
    const imageUrl = this.imageUrl().trim();
    this.submitted.emit({
      type: this.type(),
      prompt: this.prompt().trim(),
      codeSnippet: code || null,
      codeLanguage: code ? this.language() || null : null,
      imageUrl: imageUrl || null,
      imageAlt: imageUrl ? this.imageAlt().trim() : null,
      explanation: this.explanation().trim() || null,
      points: Number(this.points()),
      options: this.options().map((o) => ({ text: o.text.trim(), isCorrect: o.isCorrect })),
    });
  }

  private fill(q: AdminQuestion | null): void {
    if (!q) return;
    this.type.set(q.type);
    this.prompt.set(q.prompt);
    this.code.set(q.codeSnippet ?? '');
    this.language.set(q.codeLanguage ?? '');
    this.imageUrl.set(q.imageUrl ?? '');
    this.imageAlt.set(q.imageAlt ?? '');
    this.explanation.set(q.explanation ?? '');
    this.points.set(String(q.points));
    this.options.set(q.options.map((o) => opt(o.text, o.isCorrect)));
  }
}
