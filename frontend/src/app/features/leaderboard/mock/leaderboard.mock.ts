// ⚠️ MOCK DATA — Phase 1 UI prototype only.
// Replaced by GET /api/v1/leaderboard in Phase 7. The ranking rule here (XP earned in the
// period, ties → higher level → name) is a PLACEHOLDER: the final ranking algorithm is not
// approved yet (docs/PROJECT_SPEC.md §6) and must not be copied into the backend as-is.
import { MOCK_CURRENT_STUDENT } from '../../../mock/current-student.mock';
import type { StudentIdentity } from '../../../core/auth';
import { CkAvatarTheme } from '../../../shared/ui';
import {
  LeaderboardCourseOption,
  LeaderboardPeriod,
  LeaderboardQuery,
  LeaderboardResult,
  LeaderboardStanding,
} from '../models/leaderboard.models';

export const MOCK_LEADERBOARD_COURSES: readonly LeaderboardCourseOption[] = [
  { code: 'javascript', title: 'JavaScript Basics' },
  { code: 'python', title: 'Python Starter' },
  { code: 'web', title: 'Web Basics' },
];

/** XP per course, in MOCK_LEADERBOARD_COURSES order. */
type CourseXp = readonly [number, number, number];

interface MockStudent {
  readonly displayName: string;
  readonly avatarTheme: CkAvatarTheme;
  readonly level: number;
  readonly achievementCount: number;
  readonly xp: Readonly<Record<LeaderboardPeriod, CourseXp>>;
}

const s = (
  displayName: string,
  avatarTheme: CkAvatarTheme,
  level: number,
  achievementCount: number,
  weekly: CourseXp,
  monthly: CourseXp,
  overall: CourseXp,
): MockStudent => ({ displayName, avatarTheme, level, achievementCount, xp: { weekly, monthly, overall } });

// Web Basics has no weekly XP for anyone, to show the empty state.
const STUDENTS: readonly MockStudent[] = [
  s('Timur R.', 'astronaut', 9, 14, [500, 320, 0], [1400, 700, 100], [2600, 1500, 500]),
  s('Malika S.', 'coder-girl', 8, 12, [465, 300, 0], [1300, 650, 150], [2200, 1200, 400]),
  s('Bekzod A.', 'dragon', 8, 11, [410, 300, 0], [1100, 600, 200], [1900, 1300, 300]),
  s('Dilnoza T.', 'cat', 8, 10, [400, 240, 0], [1000, 500, 150], [2000, 800, 400]),
  s('Jasur M.', 'robot', 8, 9, [300, 290, 0], [900, 700, 100], [1500, 1200, 350]),
  s(MOCK_CURRENT_STUDENT.displayName, MOCK_CURRENT_STUDENT.avatarTheme, MOCK_CURRENT_STUDENT.level, 8, [420, 120, 0], [1000, 300, 80], [1700, 440, 200]),
  s('Sardor N.', 'coder-boy', 7, 9, [300, 200, 0], [800, 500, 100], [1400, 1000, 500]),
  s('Kamola Y.', 'astronaut', 7, 8, [260, 200, 0], [700, 450, 200], [1600, 800, 400]),
  s('Otabek I.', 'dragon', 7, 8, [250, 170, 0], [600, 500, 150], [1500, 900, 300]),
  s('Nilufar H.', 'coder-girl', 7, 7, [220, 160, 0], [600, 400, 200], [1300, 900, 400]),
  s('Islom B.', 'fox', 7, 7, [200, 140, 0], [700, 300, 100], [1400, 700, 350]),
  s('Shahzoda P.', 'cat', 7, 6, [180, 120, 0], [600, 350, 100], [1300, 800, 300]),
  s('Rustam G.', 'robot', 6, 5, [150, 100, 0], [500, 300, 50], [1200, 600, 200]),
  s('Gulnora V.', 'coder-girl', 6, 5, [120, 80, 0], [400, 250, 100], [1000, 700, 200]),
  s('Akmal D.', 'coder-boy', 5, 4, [100, 60, 0], [350, 200, 50], [900, 400, 200]),
  s('Zarina O.', 'cat', 5, 3, [80, 40, 0], [300, 150, 50], [800, 400, 150]),
  s('Doniyor X.', 'astronaut', 4, 2, [40, 20, 0], [200, 100, 0], [600, 300, 100]),
  s('Laylo U.', 'fox', 3, 1, [0, 0, 0], [100, 0, 0], [400, 100, 0]),
];

function xpFor(student: MockStudent, query: LeaderboardQuery): number {
  const perCourse = student.xp[query.period];
  if (query.courseCode === null) return perCourse.reduce((a, b) => a + b, 0);
  const i = MOCK_LEADERBOARD_COURSES.findIndex((c) => c.code === query.courseCode);
  return i < 0 ? 0 : perCourse[i];
}

const SAMPLE_YOU = MOCK_CURRENT_STUDENT.displayName;

/**
 * In-memory stand-in for the leaderboard endpoint. Students with 0 XP are not ranked.
 * `you`: the real signed-in identity shown on the sample "current student" row (its XP stays sample).
 */
export function mockLeaderboard(query: LeaderboardQuery, you?: Pick<StudentIdentity, 'displayName' | 'avatarTheme'>, limit = 10): LeaderboardResult {
  const students = you
    ? STUDENTS.map((st) => (st.displayName === SAMPLE_YOU ? { ...st, displayName: you.displayName, avatarTheme: you.avatarTheme } : st))
    : STUDENTS;
  const youName = you?.displayName ?? SAMPLE_YOU;
  const ranked: LeaderboardStanding[] = students.map((st) => ({ st, xp: xpFor(st, query) }))
    .filter((r) => r.xp > 0)
    .sort(
      (a, b) =>
        b.xp - a.xp || b.st.level - a.st.level || a.st.displayName.localeCompare(b.st.displayName),
    )
    .map(({ st, xp }, i) => ({
      rank: i + 1,
      displayName: st.displayName,
      avatarTheme: st.avatarTheme,
      level: st.level,
      xp,
      achievementCount: st.achievementCount,
      isCurrentStudent: st.displayName === youName,
    }));

  const meIndex = ranked.findIndex((r) => r.isCurrentStudent);
  return {
    query,
    entries: ranked.slice(0, limit),
    currentStudent: meIndex >= 0 ? ranked[meIndex] : null,
    nextAbove: meIndex > 0 ? ranked[meIndex - 1] : null,
    participantCount: ranked.length,
  };
}
