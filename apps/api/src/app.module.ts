import { Module } from '@nestjs/common';
import { AuthController } from './auth/auth.controller.js';
import { HealthController } from './health/health.controller.js';
import { MeController } from './me.controller.js';
import { PrismaService } from './prisma.service.js';

@Module({
  controllers: [HealthController, AuthController, MeController],
  providers: [PrismaService],
})
export class AppModule {}
