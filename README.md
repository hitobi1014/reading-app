# 심야 책방

초대받은 사람만 쓰는 독서 기록 PWA입니다.

- `apps/web`: 화면 (React, TypeScript, Vite)
- `apps/api`: 서버 (NestJS, Prisma, PostgreSQL)

## 처음 실행하기

준비물: Node.js 22.12 이상, pnpm (`npm install -g pnpm@10`)

1. [Supabase](https://supabase.com/dashboard)에서 프로젝트를 만듭니다. 지역은 **Seoul**을 고르고, **Data API는 끕니다.** 이 앱은 PostgreSQL만 씁니다.
2. 프로젝트의 **Connect**에서 **Session pooler** 주소를 복사합니다.
3. `apps/api/.env.example`을 복사해 `apps/api/.env`를 만들고 `DATABASE_URL`을 채웁니다. 비밀번호에 `@`, `#`, `/` 같은 기호가 있으면 URL 인코딩이 필요하므로, 영문과 숫자로만 만드는 편이 쉽습니다.
4. [Google Cloud Console](https://console.cloud.google.com/auth/clients)에서 웹 애플리케이션 클라이언트를 만들고, 승인된 리디렉션 URI에 `http://localhost:5173/api/auth/google/callback`을 넣습니다.
5. `.env`의 나머지 값을 채웁니다. 각 값의 설명은 `.env.example`에 있습니다.
6. 저장소 폴더에서 실행합니다.

```sh
pnpm install
pnpm db:deploy
pnpm dev
```

http://localhost:5173 에서 `ADMIN_EMAIL`에 적은 구글 계정으로 로그인되면 끝입니다.

## 명령어

| 명령 | 하는 일 |
| --- | --- |
| `pnpm dev` | 서버(3000)와 화면(5173)을 함께 실행 |
| `pnpm build` | 서버와 화면 빌드 |
| `pnpm start` | 빌드한 앱을 한 주소(3000)로 실행 |
| `pnpm test` | 서버 테스트. 데이터를 만들고 지우므로 `TEST_DATABASE_URL`에 테스트 전용 DB가 필요함. PR을 올리면 GitHub에서 자동으로 실행됨 |
| `pnpm db:migrate` | 스키마를 바꾼 뒤 마이그레이션 만들기 |
| `pnpm db:deploy` | 만들어 둔 마이그레이션 적용 |
