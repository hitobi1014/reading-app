import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { createApp } from './app.js';

if (existsSync('.env')) process.loadEnvFile('.env');

const missing = [
  'DATABASE_URL',
  'APP_URL',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'ADMIN_EMAIL',
  'COOKIE_SECRET',
].filter((name) => !process.env[name]);
if (missing.length > 0) {
  console.error(`환경변수가 비어 있습니다: ${missing.join(', ')}\napps/api/.env를 확인하세요. 설명은 .env.example에 있습니다.`);
  process.exit(1);
}
if (process.env.COOKIE_SECRET!.length < 32) {
  console.error('COOKIE_SECRET은 32자 이상이어야 합니다.');
  process.exit(1);
}

const app = await createApp();
await app.listen(process.env.PORT ?? 3000);
