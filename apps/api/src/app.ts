import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';

export const createApp = async () => {
  // 브라우저가 미리 열어 둔 연결을 기다리느라 서버가 꺼지지 않고 포트를 계속 쓰는 것을 막는다
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { forceCloseConnections: true });
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  return app;
};
