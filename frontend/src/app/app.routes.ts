import { Routes } from '@angular/router';

// Phase 1 prototype routing. Auth guards are added in Phase 2.
// Every child currently renders ComingSoon; screens 1.9–1.11 replace dashboard,
// lessons and leaderboard.
const comingSoon = () =>
  import('./shared/components/coming-soon/coming-soon').then((m) => m.ComingSoon);

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./layout/student-layout/student-layout').then((m) => m.StudentLayout),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', loadComponent: comingSoon, data: { title: 'Dashboard' }, title: 'Dashboard · CodeKids Academy' },
      { path: 'courses', loadComponent: comingSoon, data: { title: 'My Courses' }, title: 'My Courses · CodeKids Academy' },
      { path: 'lessons', loadComponent: comingSoon, data: { title: 'Video Lessons' }, title: 'Video Lessons · CodeKids Academy' },
      { path: 'games', loadComponent: comingSoon, data: { title: 'Coding Games' }, title: 'Coding Games · CodeKids Academy' },
      { path: 'leaderboard', loadComponent: comingSoon, data: { title: 'Leaderboard' }, title: 'Leaderboard · CodeKids Academy' },
      { path: 'rewards', loadComponent: comingSoon, data: { title: 'Rewards' }, title: 'Rewards · CodeKids Academy' },
      { path: 'profile', loadComponent: comingSoon, data: { title: 'My Profile' }, title: 'My Profile · CodeKids Academy' },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
