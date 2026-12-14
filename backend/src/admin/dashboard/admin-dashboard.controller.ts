import { Controller, Get } from '@nestjs/common';
import { Roles } from '../../auth/roles.decorator';
import { AdminDashboardService } from './admin-dashboard.service';

/** Overview numbers for the admin home page. SUPER_ADMIN only. */
@Roles('SUPER_ADMIN')
@Controller('admin/dashboard')
export class AdminDashboardController {
  constructor(private readonly dashboard: AdminDashboardService) {}

  @Get()
  async get() {
    return { data: await this.dashboard.get() };
  }
}
