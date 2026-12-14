// ⚠️ MOCK DATA — Phase 1 UI prototype only (task 1.10).
// Replaced by GET /api/v1/lessons/:id and the course outline API in Phase 4.
import { LessonDetail, ModuleOutline } from '../models/lesson.models';

export const MOCK_LESSON: LessonDetail = {
  id: 'les-js-14',
  courseTitle: 'JavaScript Basics',
  moduleTitle: 'Module 3 · Loops',
  number: 14,
  title: 'Repeat with for loops',
  description:
    'Loops let the computer repeat work for you. In this lesson you will build a for loop step by step, ' +
    'count up and down, and add numbers together without writing the same line again and again.',
  objectives: [
    'Name the three parts of a for loop header',
    'Predict what a simple loop prints',
    'Use a loop to add up a list of numbers',
    'Stop a loop early with break',
  ],
  estimatedMinutes: 12,
  xpReward: 50,
  video: {
    provider: 'external-url',
    providerRef: 'mock://js-basics/lesson-14',
    durationSeconds: 720,
    segmentSeconds: 10,
    requiredCoverage: 0.9,
  },
};

export const MOCK_MODULE_OUTLINE: ModuleOutline = {
  id: 'mod-js-3',
  title: 'Module 3 · Loops',
  lessons: [
    { id: 'les-js-12', number: 12, title: 'Why we need loops', durationMinutes: 8, status: 'completed' },
    { id: 'les-js-13', number: 13, title: 'while loops', durationMinutes: 10, status: 'completed' },
    { id: 'les-js-14', number: 14, title: 'Repeat with for loops', durationMinutes: 12, status: 'current' },
    { id: 'les-js-15', number: 15, title: 'Loops over arrays', durationMinutes: 11, status: 'locked' },
    { id: 'les-js-16', number: 16, title: 'Nested loops', durationMinutes: 14, status: 'locked' },
    { id: 'les-js-17', number: 17, title: 'Project: Times-table printer', durationMinutes: 15, status: 'locked' },
  ],
};
