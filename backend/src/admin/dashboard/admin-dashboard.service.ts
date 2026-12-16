import { Injectable } from '@nestjs/common';
import type { AuditAction } from '../../audit/audit.service';
import { PrismaService } from '../../database/prisma.service';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Audit actions shown as "recent activity" (no failed logins: they are noise and may be attacks). */
export const ACTIVITY_ACTIONS: readonly AuditAction[] = [
  'LOGIN_SUCCEEDED',
  'STUDENT_CREATED',
  'STUDENT_UPDATED',
  'STUDENT_ACTIVATED',
  'STUDENT_DEACTIVATED',
  'STUDENT_PASSWORD_RESET',
];

export interface ActivityItem {
  readonly id: string;
  readonly action: string;
  readonly createdAt: string;
  /** The student concerned; null for the admin's own logins or removed records. */
  readonly student: { readonly id: string; readonly publicDisplayName: string } | null;
}

export interface AdminDashboard {
  readonly students: {
    readonly total: number;
    readonly active: number;
    readonly inactive: number;
    readonly signedInLast7Days: number;
    readonly createdLast30Days: number;
  };
  readonly content: {
    readonly courses: { readonly draft: number; readonly published: number; readonly archived: number };
    readonly modules: number;
    readonly lessons: { readonly total: number; readonly published: number };
    readonly lessonsWithVideo: number;
    readonly lessonsWithQuiz: number;
    readonly questions: number;
  };
  /** Learning and quiz results over all students (5.5). */
  readonly learning: {
    readonly lessonsCompleted: number;
    /** Submitted attempts (open ones are not results yet). */
    readonly quizAttempts: number;
    readonly quizAttemptsPassed: number;
    /** Mean score of submitted attempts, 0–100, one decimal; null without attempts. */
    readonly averageQuizScore: number | null;
    /** Students currently locked out of a quiz until they rewatch. */
    readonly quizzesLocked: number;
    /** Phase 6: XP paid to all students (ledger sum) and badges earned. */
    readonly xpAwarded: number;
    readonly achievementsEarned: number;
  };
  readonly recentActivity: readonly ActivityItem[];
  readonly generatedAt: string;
}

/** Real counts only. */
@Injectable()
export class AdminDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async get(now = new Date()): Promise<AdminDashboard> {
    const db = this.prisma;
    const since7 = new Date(now.getTime() - 7 * DAY_MS);
    const since30 = new Date(now.getTime() - 30 * DAY_MS);
    const student = { role: 'STUDENT' } as const;

    const [total, active, signedIn7, created30, courseGroups, modules, lessons, publishedLessons, videos, quizzes, questions, audit, completed, attempts, passedAttempts, locked, xp, badges] =
      await db.$transaction([
        db.user.count({ where: student }),
        db.user.count({ where: { ...student, isActive: true } }),
        db.user.count({ where: { ...student, lastLoginAt: { gte: since7 } } }),
        db.user.count({ where: { ...student, createdAt: { gte: since30 } } }),
        db.course.groupBy({ by: ['status'], _count: { _all: true }, orderBy: { status: 'asc' } }),
        db.module.count(),
        db.lesson.count(),
        db.lesson.count({ where: { status: 'PUBLISHED' } }),
        db.video.count(),
        db.quiz.count(),
        db.question.count(),
        db.auditLog.findMany({
          where: { action: { in: [...ACTIVITY_ACTIONS] }, entityType: 'User' },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: 8,
          select: { id: true, action: true, createdAt: true, entityId: true },
        }),
        db.lessonProgress.count({ where: { status: 'COMPLETED' } }),
        db.quizAttempt.aggregate({ where: { status: 'SUBMITTED' }, _count: { _all: true }, _avg: { scorePercent: true } }),
        db.quizAttempt.count({ where: { passed: true } }),
        db.lessonProgress.count({ where: { status: 'QUIZ_LOCKED' } }),
        db.xpTransaction.aggregate({ _sum: { amount: true } }),
        db.studentAchievement.count(),
      ]);

    const byStatus = (s: string) => {
      const g = courseGroups.find((x) => x.status === s);
      return typeof g?._count === 'object' ? (g._count._all ?? 0) : 0;
    };

    const ids = [...new Set(audit.map((a) => a.entityId).filter((v): v is string => !!v))];
    const profiles = ids.length
      ? await db.studentProfile.findMany({ where: { userId: { in: ids } }, select: { userId: true, publicDisplayName: true } })
      : [];
    const nameOf = new Map(profiles.map((p) => [p.userId, p.publicDisplayName]));

    return {
      students: { total, active, inactive: total - active, signedInLast7Days: signedIn7, createdLast30Days: created30 },
      content: {
        courses: { draft: byStatus('DRAFT'), published: byStatus('PUBLISHED'), archived: byStatus('ARCHIVED') },
        modules,
        lessons: { total: lessons, published: publishedLessons },
        lessonsWithVideo: videos,
        lessonsWithQuiz: quizzes,
        questions,
      },
      learning: {
        lessonsCompleted: completed,
        quizAttempts: attempts._count._all,
        quizAttemptsPassed: passedAttempts,
        averageQuizScore: attempts._avg.scorePercent === null ? null : Math.round(attempts._avg.scorePercent * 10) / 10,
        quizzesLocked: locked,
        xpAwarded: xp._sum.amount ?? 0,
        achievementsEarned: badges,
      },
      recentActivity: audit.map((a) => {
        const name = a.entityId ? nameOf.get(a.entityId) : undefined;
        return {
          id: a.id,
          action: a.action,
          createdAt: a.createdAt.toISOString(),
          student: a.entityId && name ? { id: a.entityId, publicDisplayName: name } : null,
        };
      }),
      generatedAt: now.toISOString(),
    };
  }
}
