// ⚠️ MOCK DATA — Phase 1 UI prototype only (task 1.9).
// Realistic sample values to judge the visual design. Replaced by GET /api/v1/me/dashboard
// in Phase 4. Names are fictional.
import { MOCK_CURRENT_STUDENT } from '../../../mock/current-student.mock';
import { StudentDashboardData } from '../models/dashboard.models';

export const MOCK_DASHBOARD: StudentDashboardData = {
  student: {
    firstName: MOCK_CURRENT_STUDENT.firstName,
    displayName: MOCK_CURRENT_STUDENT.displayName,
    avatarTheme: MOCK_CURRENT_STUDENT.avatarTheme,
    level: MOCK_CURRENT_STUDENT.level,
    xp: MOCK_CURRENT_STUDENT.xp,
    levelStartXp: 1800,
    nextLevelXp: MOCK_CURRENT_STUDENT.xpForNextLevel,
    streakDays: 5,
  },
  continueLearning: {
    courseTitle: 'JavaScript Basics',
    courseCode: 'javascript',
    moduleTitle: 'Module 3 · Loops',
    lessonTitle: 'Repeat with for loops',
    lessonNumber: 14,
    lessonsInCourse: 32,
    lessonsCompleted: 13,
    estimatedMinutes: 12,
    lessonPath: '/lessons',
  },
  stats: {
    lessonsCompleted: 41,
    learningMinutes: 1130,
    quizSuccessRate: 87,
    quizzesPassed: 39,
  },
  weeklyActivity: [
    { day: 'Mon', minutes: 0, isToday: false },
    { day: 'Tue', minutes: 40, isToday: false },
    { day: 'Wed', minutes: 20, isToday: false },
    { day: 'Thu', minutes: 35, isToday: false },
    { day: 'Fri', minutes: 55, isToday: false },
    { day: 'Sat', minutes: 30, isToday: true },
    { day: 'Sun', minutes: 0, isToday: false },
  ],
  missions: [
    { code: 'complete-lesson', title: 'Complete 1 lesson', progress: 1, target: 1, xpReward: 20 },
    { code: 'pass-quiz', title: 'Pass 1 quiz', progress: 0, target: 1, xpReward: 30 },
    { code: 'solve-challenge', title: 'Solve 2 coding challenges', progress: 1, target: 2, xpReward: 40 },
    { code: 'earn-xp', title: 'Earn 100 XP today', progress: 60, target: 100, xpReward: 25 },
  ],
  leaderboard: {
    top: [
      { rank: 1, displayName: 'Timur R.', avatarTheme: 'astronaut', level: 9, xp: 820, isCurrentStudent: false },
      { rank: 2, displayName: 'Malika S.', avatarTheme: 'coder-girl', level: 8, xp: 765, isCurrentStudent: false },
      { rank: 3, displayName: 'Bekzod A.', avatarTheme: 'dragon', level: 8, xp: 710, isCurrentStudent: false },
    ],
    currentStudent: {
      rank: 6,
      displayName: MOCK_CURRENT_STUDENT.displayName,
      avatarTheme: MOCK_CURRENT_STUDENT.avatarTheme,
      level: MOCK_CURRENT_STUDENT.level,
      xp: 540,
      isCurrentStudent: true,
    },
  },
  achievements: [
    { code: 'quiz-ace', title: 'Quiz Ace', tier: 'gold', earnedLabel: 'Today' },
    { code: 'streak', title: '5-Day Streak', tier: 'silver', earnedLabel: 'Yesterday' },
    { code: 'html-explorer', title: 'HTML Explorer', tier: 'bronze', earnedLabel: '3 days ago' },
    { code: 'bug-hunter', title: 'Bug Hunter', tier: 'special', earnedLabel: 'Last week' },
  ],
  games: {
    levelsCompleted: 7,
    levelsTotal: 20,
    nextGameTitle: 'Robot Maze: Loops',
  },
};
