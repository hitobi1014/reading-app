import { Module } from '@nestjs/common';
import { AuthController } from './auth/auth.controller.js';
import { HealthController } from './health/health.controller.js';
import { AdminInvitesController } from './invites/admin-invites.controller.js';
import { InvitesController } from './invites/invites.controller.js';
import { MeController } from './me.controller.js';
import { PrismaService } from './prisma.service.js';
import { TasksController } from './tasks/tasks.controller.js';

@Module({
  controllers: [
    HealthController,
    AuthController,
    InvitesController,
    AdminInvitesController,
    MeController,
    TasksController,
  ],
  providers: [PrismaService],
})
export class AppModule {}
