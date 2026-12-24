import 'reflect-metadata';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { createApp } from '../app.js';

if (existsSync('.env')) process.loadEnvFile('.env');

test('DB에 연결되면 정상으로 응답한다', async () => {
  const app = await createApp();
  await app.listen(0);
  try {
    const response = await fetch(`${await app.getUrl()}/api/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'ok', db: 'up' });
  } finally {
    await app.close();
  }
});

test('DB에 연결할 수 없으면 503으로 응답한다', async () => {
  const databaseUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgresql://nobody:nothing@127.0.0.1:1/none';
  const app = await createApp();
  process.env.DATABASE_URL = databaseUrl;
  await app.listen(0);
  try {
    const response = await fetch(`${await app.getUrl()}/api/health`);
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { status: 'error', db: 'down' });
  } finally {
    await app.close();
  }
});
