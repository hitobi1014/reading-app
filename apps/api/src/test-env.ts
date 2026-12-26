// 테스트는 데이터를 만들고 지우므로 실제로 쓰는 DB(.env)에는 연결하지 않는다
if (!process.env.TEST_DATABASE_URL) {
  throw new Error('TEST_DATABASE_URL이 없습니다. 테스트 전용 DB 주소를 넣어 주세요.');
}
Object.assign(process.env, {
  DATABASE_URL: process.env.TEST_DATABASE_URL,
  APP_URL: 'http://localhost:5173',
  GOOGLE_CLIENT_ID: 'test-client',
  GOOGLE_CLIENT_SECRET: 'test-secret',
  ADMIN_EMAIL: 'Admin@example.com',
  YES24_API_KEY: 'test-yes24',
  PUSH_SECRET: 'test-push-secret',
  COOKIE_SECRET: 'test-cookie-secret-test-cookie-secret',
});
