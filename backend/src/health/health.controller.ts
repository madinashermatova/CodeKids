import { Controller, Get, HttpStatus } from '@nestjs/common';
import { Public } from '../auth/public.decorator';
import { AppException } from '../common/app-exception';
import { PrismaService } from '../database/prisma.service';

export interface HealthStatus {
  readonly status: 'ok';
  readonly database: 'up';
  readonly uptimeSeconds: number;
}

/** Health probe. Reveals no versions or configuration; 503 when the database is unreachable. */
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  async check(): Promise<{ data: HealthStatus }> {
    if (!(await this.prisma.isHealthy())) {
      throw new AppException(
        'SERVICE_UNAVAILABLE',
        'The service is temporarily unavailable.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    return { data: { status: 'ok', database: 'up', uptimeSeconds: Math.floor(process.uptime()) } };
  }
}
