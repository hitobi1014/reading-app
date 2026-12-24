import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module.js';

const webDist = join(import.meta.dirname, '../../web/dist');

export const createApp = async () => {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();

  // 빌드한 웹 앱을 API와 같은 주소로 제공한다. 개발 중에는 Vite가 화면을 맡는다.
  if (existsSync(webDist)) {
    app.useStaticAssets(webDist);
    app.use((req: Request, res: Response, next: NextFunction) => {
      const isPage = req.method === 'GET' && !/^\/api(\/|$)/.test(req.path) && req.accepts('html');
      if (isPage) res.sendFile(join(webDist, 'index.html'));
      else next();
    });
  }

  return app;
};
