import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/auth';

// Guards are UX only — the API enforces every rule again.
export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login/login-page').then((m) => m.LoginPage),
    title: 'Sign in · CodeKids Academy',
  },
  {
    path: 'admin',
    canActivate: [authGuard, roleGuard('SUPER_ADMIN')],
    loadComponent: () => import('./layout/admin-layout/admin-layout').then((m) => m.AdminLayout),
    children: [
      { path: '', pathMatch: 'full', loadComponent: () => import('./features/admin/dashboard/admin-dashboard').then((m) => m.AdminDashboardPage), data: { title: 'Dashboard' }, title: 'Admin · CodeKids Academy' },
      {
        path: 'students',
        children: [
          { path: '', loadComponent: () => import('./features/admin/students/students-list').then((m) => m.StudentsListPage), data: { title: 'Students' }, title: 'Students · Admin · CodeKids Academy' },
          { path: 'new', loadComponent: () => import('./features/admin/students/student-create').then((m) => m.StudentCreatePage), data: { title: 'New student' }, title: 'New student · Admin · CodeKids Academy' },
          { path: ':id', loadComponent: () => import('./features/admin/students/student-detail').then((m) => m.StudentDetailPage), data: { title: 'Student' }, title: 'Student · Admin · CodeKids Academy' },
        ],
      },
      {
        path: 'courses',
        children: [
          { path: '', loadComponent: () => import('./features/admin/courses/courses-list').then((m) => m.CoursesListPage), data: { title: 'Courses' }, title: 'Courses · Admin · CodeKids Academy' },
          { path: 'new', loadComponent: () => import('./features/admin/courses/course-create').then((m) => m.CourseCreatePage), data: { title: 'New course' }, title: 'New course · Admin · CodeKids Academy' },
          { path: ':id', loadComponent: () => import('./features/admin/courses/course-detail').then((m) => m.CourseDetailPage), data: { title: 'Course' }, title: 'Course · Admin · CodeKids Academy' },
          { path: ':courseId/lessons/:lessonId', loadComponent: () => import('./features/admin/courses/lesson-edit').then((m) => m.LessonEditPage), data: { title: 'Lesson' }, title: 'Lesson · Admin · CodeKids Academy' },
        ],
      },
      { path: 'analytics', loadComponent: () => import('./features/admin/analytics/analytics-page').then((m) => m.AnalyticsPage), data: { title: 'Analytics' }, title: 'Analytics · Admin · CodeKids Academy' },
      { path: 'ranking', loadComponent: () => import('./features/admin/ranking/ranking-settings-page').then((m) => m.RankingSettingsPage), data: { title: 'Ranking settings' }, title: 'Ranking settings · Admin · CodeKids Academy' },
      { path: 'audit', loadComponent: () => import('./features/admin/audit/audit-log').then((m) => m.AuditLogPage), data: { title: 'Audit log' }, title: 'Audit log · Admin · CodeKids Academy' },
      { path: '**', redirectTo: '' },
    ],
  },
  {
    path: '',
    canActivate: [authGuard, roleGuard('STUDENT')],
    loadComponent: () =>
      import('./layout/student-layout/student-layout').then((m) => m.StudentLayout),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', loadComponent: () => import('./features/student-dashboard/student-dashboard').then((m) => m.StudentDashboard), data: { title: 'Dashboard' }, title: 'Dashboard · CodeKids Academy' },
      { path: 'courses', loadComponent: () => import('./features/courses/course-catalog').then((m) => m.CourseCatalog), data: { title: 'My Courses' }, title: 'My Courses · CodeKids Academy' },
      { path: 'courses/:slug', loadComponent: () => import('./features/courses/course-page').then((m) => m.CoursePage), data: { title: 'Course' }, title: 'Course · CodeKids Academy' },
      { path: 'lessons', pathMatch: 'full', redirectTo: 'courses' },
      { path: 'lessons/:id', loadComponent: () => import('./features/lessons/lesson-page').then((m) => m.LessonPage), data: { title: 'Lesson' }, title: 'Lesson · CodeKids Academy' },
      { path: 'games/maze/:code', loadComponent: () => import('./features/games/maze/maze-level-page').then((m) => m.MazeLevelPage), data: { title: 'Robo Maze' }, title: 'Robo Maze · CodeKids Academy' },
      { path: 'games', loadComponent: () => import('./features/games/map/games-page').then((m) => m.GamesPage), data: { title: 'Coding Games' }, title: 'Coding Games · CodeKids Academy' },
      { path: 'leaderboard', loadComponent: () => import('./features/leaderboard/leaderboard-page').then((m) => m.LeaderboardPage), data: { title: 'Leaderboard' }, title: 'Leaderboard · CodeKids Academy' },
      { path: 'rewards', loadComponent: () => import('./features/rewards/rewards-page').then((m) => m.RewardsPage), data: { title: 'Rewards' }, title: 'Rewards · CodeKids Academy' },
      { path: 'profile', loadComponent: () => import('./features/profile/profile-page').then((m) => m.ProfilePage), data: { title: 'My Profile' }, title: 'My Profile · CodeKids Academy' },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
