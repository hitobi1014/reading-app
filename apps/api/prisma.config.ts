import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // prisma generate는 DB 주소 없이도 실행되어야 한다
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
