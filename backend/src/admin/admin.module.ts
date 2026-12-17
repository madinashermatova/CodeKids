import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { GamificationModule } from '../gamification/gamification.module';
import { LeaderboardModule } from '../leaderboard/leaderboard.module';
import { LearningModule } from '../learning/learning.module';
import { VideoModule } from '../video/video.module';
import { AdminAnalyticsController } from './analytics/admin-analytics.controller';
import { AdminAnalyticsService } from './analytics/admin-analytics.service';
import { AdminAuditController } from './audit/admin-audit.controller';
import { AdminAuditService } from './audit/admin-audit.service';
import { AdminContentController } from './content/admin-content.controller';
import { AdminCoursesService } from './content/admin-courses.service';
import { AdminLessonsService } from './content/admin-lessons.service';
import { AdminModulesService } from './content/admin-modules.service';
import { AdminQuizzesController } from './content/admin-quizzes.controller';
import { AdminQuizzesService } from './content/admin-quizzes.service';
import { AdminDashboardController } from './dashboard/admin-dashboard.controller';
import { AdminDashboardService } from './dashboard/admin-dashboard.service';
import { AdminRankingController } from './ranking/admin-ranking.controller';
import { AdminRankingService } from './ranking/admin-ranking.service';
import { AdminStudentsController } from './students/admin-students.controller';
import { AdminStudentsService } from './students/admin-students.service';

/** SUPER_ADMIN APIs under /api/v1/admin. Every controller here must carry @Roles('SUPER_ADMIN'). */
@Module({
  imports: [AuthModule, VideoModule, LearningModule, GamificationModule, LeaderboardModule],
  controllers: [AdminAnalyticsController, AdminAuditController, AdminDashboardController, AdminStudentsController, AdminContentController, AdminQuizzesController, AdminRankingController],
  providers: [AdminAnalyticsService, AdminAuditService, AdminDashboardService, AdminStudentsService, AdminCoursesService, AdminModulesService, AdminLessonsService, AdminQuizzesService, AdminRankingService],
})
export class AdminModule {}
