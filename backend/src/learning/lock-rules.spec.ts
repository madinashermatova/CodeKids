import { courseCompleted, lessonStates } from './lock-rules';

describe('lessonStates (P4-3, P4-4)', () => {
  it('opens only the first lesson for a new student', () => {
    expect(lessonStates(false, [null, null, null])).toEqual(['AVAILABLE', 'LOCKED', 'LOCKED']);
  });

  it('a watched video does not open the next lesson — only completion does', () => {
    expect(lessonStates(false, ['VIDEO_WATCHED', null])).toEqual(['VIDEO_WATCHED', 'LOCKED']);
    expect(lessonStates(false, ['QUIZ_LOCKED', null])).toEqual(['QUIZ_LOCKED', 'LOCKED']);
    expect(lessonStates(false, ['COMPLETED', null, null])).toEqual(['COMPLETED', 'AVAILABLE', 'LOCKED']);
    expect(lessonStates(false, ['COMPLETED', 'VIDEO_IN_PROGRESS'])).toEqual(['COMPLETED', 'VIDEO_IN_PROGRESS']);
  });

  it('locks everything in a locked course except lessons already completed', () => {
    expect(lessonStates(true, [null, null])).toEqual(['LOCKED', 'LOCKED']);
    expect(lessonStates(true, ['COMPLETED', 'VIDEO_IN_PROGRESS'])).toEqual(['COMPLETED', 'LOCKED']);
  });

  it('a lesson inserted before completed ones blocks what follows it, but not completed lessons', () => {
    expect(lessonStates(false, ['COMPLETED', null, 'COMPLETED', 'VIDEO_IN_PROGRESS'])).toEqual(['COMPLETED', 'AVAILABLE', 'COMPLETED', 'LOCKED']);
  });

  it('a course is completed only when every visible lesson is', () => {
    expect(courseCompleted([])).toBe(false);
    expect(courseCompleted(['COMPLETED', 'VIDEO_WATCHED'])).toBe(false);
    expect(courseCompleted(['COMPLETED', 'COMPLETED'])).toBe(true);
  });
});
