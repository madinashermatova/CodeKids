// ⚠️ MOCK SERVER — Phase 1 UI prototype only (task 1.10).
//
// Simulates the Phase 5 backend so the quiz UI can be reviewed end to end. In the real system
// ALL of this runs on the server inside a DB transaction: answer key, grading, attempt limits,
// pass mark, rewatch rule and XP. The frontend must never contain the answer key.
// Delete this file when the quiz API exists.
import {
  QuestionFeedback,
  QuizAnswers,
  QuizAttemptResult,
  QuizQuestion,
  QuizStatus,
} from '../models/quiz.models';

interface AnswerKeyEntry {
  readonly correct: readonly string[];
  readonly explanation: string;
  /** Points back to the video without giving the answer away. */
  readonly hint: string;
}

export const MOCK_QUESTIONS: readonly QuizQuestion[] = [
  {
    id: 'q1',
    type: 'output-prediction',
    prompt: 'What does this code print?',
    code: 'for (let i = 0; i < 3; i++) {\n  console.log(i);\n}',
    multiSelect: false,
    options: [
      { id: 'a', text: '0 1 2' },
      { id: 'b', text: '1 2 3' },
      { id: 'c', text: '0 1 2 3' },
      { id: 'd', text: '3' },
    ],
  },
  {
    id: 'q2',
    type: 'true-false',
    prompt: 'A for loop can count down as well as up.',
    multiSelect: false,
    options: [
      { id: 'true', text: 'True' },
      { id: 'false', text: 'False' },
    ],
  },
  {
    id: 'q3',
    type: 'code-reading',
    prompt: 'What is the value of total after the loop finishes?',
    code: 'let total = 0;\nfor (let i = 1; i <= 4; i++) {\n  total += i;\n}',
    multiSelect: false,
    options: [
      { id: 'a', text: '4' },
      { id: 'b', text: '6' },
      { id: 'c', text: '10' },
      { id: 'd', text: '15' },
    ],
  },
  {
    id: 'q4',
    type: 'multiple',
    prompt: 'Which parts can you find inside a for loop header? Select all that apply.',
    multiSelect: true,
    options: [
      { id: 'a', text: 'A starting value (let i = 0)' },
      { id: 'b', text: 'A condition (i < 10)' },
      { id: 'c', text: 'An update (i++)' },
      { id: 'd', text: 'A return value' },
    ],
  },
  {
    id: 'q5',
    type: 'logic',
    prompt: 'Which loop never stops?',
    multiSelect: false,
    options: [
      { id: 'a', text: 'for (let i = 0; i < 5; i++)' },
      { id: 'b', text: 'for (let i = 5; i > 0; i--)' },
      { id: 'c', text: 'for (let i = 0; i < 5; i--)' },
      { id: 'd', text: 'for (let i = 0; i < 0; i++)' },
    ],
  },
  {
    id: 'q6',
    type: 'single',
    prompt: 'Which keyword stops a loop immediately?',
    multiSelect: false,
    options: [
      { id: 'a', text: 'stop' },
      { id: 'b', text: 'break' },
      { id: 'c', text: 'exit' },
      { id: 'd', text: 'return false' },
    ],
  },
];

const ANSWER_KEY: Readonly<Record<string, AnswerKeyEntry>> = {
  q1: {
    correct: ['a'],
    explanation: 'i starts at 0 and the loop stops before i reaches 3, so it prints 0, 1 and 2.',
    hint: 'Check where i starts and when the condition i < 3 stops the loop. Rewind to 2:10.',
  },
  q2: {
    correct: ['true'],
    explanation: 'Start high and use i-- to count down, e.g. for (let i = 3; i > 0; i--).',
    hint: 'Think about what i-- does. The video shows this at 6:40.',
  },
  q3: {
    correct: ['c'],
    explanation: 'The loop adds 1 + 2 + 3 + 4, which equals 10.',
    hint: 'Write down the value of total after each round of the loop.',
  },
  q4: {
    correct: ['a', 'b', 'c'],
    explanation: 'A for header has a start, a condition and an update. Loops do not return values.',
    hint: 'Look at the parts between the brackets of the for header (1:30 in the video).',
  },
  q5: {
    correct: ['c'],
    explanation: 'i starts at 0 and keeps going down, so i < 5 is always true.',
    hint: 'For each loop, ask: will the condition ever become false?',
  },
  q6: {
    correct: ['b'],
    explanation: 'break exits the loop right away.',
    hint: 'The video covers leaving a loop early at 10:05.',
  },
};

const PASSING_SCORE = 80;
const ATTEMPTS_PER_SET = 3;
const XP_FOR_PASS = 50;

/** In-memory stand-in for the quiz API; one instance per lesson page. */
export class MockQuizServer {
  private attemptSet = 1;
  private attemptsUsed = 0;
  private passed = false;
  private bestScore: number | null = null;
  private videoRequired = true;
  private lockedForRewatch = false;
  private xpAwarded = false;

  status(): QuizStatus {
    return {
      quizId: 'quiz-js-14',
      questionCount: MOCK_QUESTIONS.length,
      passingScore: PASSING_SCORE,
      attemptsPerSet: ATTEMPTS_PER_SET,
      attemptSet: this.attemptSet,
      attemptsUsedInSet: this.attemptsUsed,
      passed: this.passed,
      bestScore: this.bestScore,
      videoRequired: this.videoRequired,
      lockedForRewatch: this.lockedForRewatch,
    };
  }

  /**
   * Server confirms the required video coverage for a watch cycle. Only the cycle that
   * matches the current requirement counts: cycle N unlocks attempt set N, so coverage from an
   * earlier watch can never unlock a new set of attempts.
   */
  confirmVideoWatched(cycle: number): QuizStatus {
    const expected = this.lockedForRewatch ? this.attemptSet + 1 : this.attemptSet;
    if (!this.videoRequired || cycle !== expected) return this.status();
    this.videoRequired = false;
    if (this.lockedForRewatch) {
      this.lockedForRewatch = false;
      this.attemptSet += 1;
      this.attemptsUsed = 0;
    }
    return this.status();
  }

  questions(): readonly QuizQuestion[] {
    return MOCK_QUESTIONS;
  }

  submit(answers: QuizAnswers): QuizAttemptResult {
    if (this.passed) throw new Error('ALREADY_PASSED');
    if (this.videoRequired) throw new Error('VIDEO_NOT_WATCHED');
    if (this.lockedForRewatch || this.attemptsUsed >= ATTEMPTS_PER_SET) throw new Error('QUIZ_LOCKED');

    this.attemptsUsed += 1;
    const graded = MOCK_QUESTIONS.map((q) => {
      const key = ANSWER_KEY[q.id];
      const given = [...(answers[q.id] ?? [])].sort();
      const expected = [...key.correct].sort();
      const correct = given.length === expected.length && given.every((v, i) => v === expected[i]);
      return { q, key, correct };
    });
    const correctCount = graded.filter((g) => g.correct).length;
    const scorePercent = Math.round((correctCount / MOCK_QUESTIONS.length) * 100);
    const passed = scorePercent >= PASSING_SCORE;

    this.bestScore = Math.max(this.bestScore ?? 0, scorePercent);
    let xp = 0;
    if (passed) {
      this.passed = true;
      if (!this.xpAwarded) {
        this.xpAwarded = true; // idempotent: XP only once per quiz
        xp = XP_FOR_PASS;
      }
    } else if (this.attemptsUsed >= ATTEMPTS_PER_SET) {
      this.lockedForRewatch = true;
      this.videoRequired = true;
    }

    const feedback: QuestionFeedback[] = graded.map(({ q, key, correct }) => ({
      questionId: q.id,
      correct,
      explanation: passed ? key.explanation : null,
      correctOptionIds: passed ? key.correct : null,
      hint: !passed && !correct ? key.hint : null,
    }));

    return {
      attemptNumber: this.attemptsUsed,
      scorePercent,
      correctCount,
      questionCount: MOCK_QUESTIONS.length,
      passed,
      xpAwarded: xp,
      feedback,
      status: this.status(),
    };
  }
}
