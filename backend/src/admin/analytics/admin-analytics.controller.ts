import { Controller, Get } from '@nestjs/common';
import { Roles } from '../../auth/roles.decorator';
import { AdminAnalyticsService } from './admin-analytics.service';

/** Platform-wide statistics for the admin Analytics page. SUPER_ADMIN only, read-only. */
@Roles('SUPER_ADMIN')
@Controller('admin/analytics')
export class AdminAnalyticsController {
  constructor(private readonly analytics: AdminAnalyticsService) {}

  @Get()
  async get() {
    return { data: await this.analytics.get() };
  }
}
