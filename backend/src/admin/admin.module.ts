import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminStudentsController } from './students/admin-students.controller';
import { AdminStudentsService } from './students/admin-students.service';

/** SUPER_ADMIN APIs under /api/v1/admin. Every controller here must carry @Roles('SUPER_ADMIN'). */
@Module({
  imports: [AuthModule],
  controllers: [AdminStudentsController],
  providers: [AdminStudentsService],
})
export class AdminModule {}
