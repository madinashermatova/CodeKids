import type { QuestionDto } from './dto/quiz.dto';
import { questionProblems } from './quiz-rules';

const q = (over: Partial<QuestionDto>): QuestionDto => ({
  type: 'SINGLE_CHOICE',
  prompt: 'Which tag makes the biggest heading?',
  options: [
    { text: '<h1>', isCorrect: true },
    { text: '<h6>', isCorrect: false },
  ],
  ...over,
});
const fields = (dto: QuestionDto) => questionProblems(dto).map((p) => p.field);

describe('questionProblems', () => {
  it('accepts a valid single-choice question', () => {
    expect(questionProblems(q({}))).toEqual([]);
  });

  it('single-answer types need exactly one correct option', () => {
    for (const type of ['SINGLE_CHOICE', 'TRUE_FALSE', 'LOGIC'] as const) {
      const none = q({ type, options: [{ text: 'a', isCorrect: false }, { text: 'b', isCorrect: false }] });
      const two = q({ type, options: [{ text: 'a', isCorrect: true }, { text: 'b', isCorrect: true }] });
      expect(questionProblems(none)).toEqual([{ field: 'options', issue: 'mark exactly one option as correct' }]);
      expect(questionProblems(two)).toEqual([{ field: 'options', issue: 'mark exactly one option as correct' }]);
    }
  });

  it('multiple choice allows several correct options but not none', () => {
    const opts = (a: boolean, b: boolean, c: boolean) => [
      { text: 'a', isCorrect: a },
      { text: 'b', isCorrect: b },
      { text: 'c', isCorrect: c },
    ];
    expect(questionProblems(q({ type: 'MULTIPLE_CHOICE', options: opts(true, true, false) }))).toEqual([]);
    expect(questionProblems(q({ type: 'MULTIPLE_CHOICE', options: opts(true, true, true) }))).toEqual([]);
    expect(fields(q({ type: 'MULTIPLE_CHOICE', options: opts(false, false, false) }))).toEqual(['options']);
  });

  it('true/false has exactly two options', () => {
    const three = q({ type: 'TRUE_FALSE', options: [{ text: 'True', isCorrect: true }, { text: 'False', isCorrect: false }, { text: 'Maybe', isCorrect: false }] });
    expect(questionProblems(three)).toEqual([{ field: 'options', issue: 'a true/false question has exactly two options' }]);
  });

  it('rejects repeated option texts, ignoring case', () => {
    const dup = q({ options: [{ text: 'Yes', isCorrect: true }, { text: 'yes', isCorrect: false }] });
    expect(questionProblems(dup)).toEqual([{ field: 'options.1.text', issue: 'repeats another option' }]);
  });

  it('code questions need the code', () => {
    expect(fields(q({ type: 'CODE_READING' }))).toEqual(['codeSnippet']);
    expect(fields(q({ type: 'OUTPUT_PREDICTION', codeSnippet: null }))).toEqual(['codeSnippet']);
    expect(questionProblems(q({ type: 'OUTPUT_PREDICTION', codeSnippet: 'console.log(2 + 2)', codeLanguage: 'javascript' }))).toEqual([]);
  });

  it('a language without code is a mistake', () => {
    expect(fields(q({ codeLanguage: 'css' }))).toEqual(['codeLanguage']);
  });

  it('an image needs alt text and alt text needs an image', () => {
    expect(fields(q({ imageUrl: 'https://cdn.example.org/a.png' }))).toEqual(['imageAlt']);
    expect(fields(q({ imageAlt: 'A red button' }))).toEqual(['imageUrl']);
    expect(questionProblems(q({ imageUrl: 'https://cdn.example.org/a.png', imageAlt: 'A red button' }))).toEqual([]);
  });
});
