import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../../auth/roles.decorator';
import { AdminAuditService } from './admin-audit.service';
import { ListAuditLogsQuery } from './audit-log.dto';

/** Read-only audit log (docs/API.md "Admin — audit log"). SUPER_ADMIN only. */
@Roles('SUPER_ADMIN')
@Controller('admin/audit-logs')
export class AdminAuditController {
  constructor(private readonly audit: AdminAuditService) {}

  @Get()
  list(@Query() query: ListAuditLogsQuery) {
    return this.audit.list(query);
  }

  @Get('filters')
  async filters() {
    return { data: await this.audit.filters() };
  }
}
