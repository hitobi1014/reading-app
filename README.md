# 심야 책방

초대받은 사람만 쓰는, 목표와 할 일과 독서를 함께 관리하는 PWA입니다.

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
| `pnpm test` | 서버 테스트. 데이터를 만들고 지우므로 `TEST_DATABASE_URL`에 테스트 전용 DB가 필요함. PR을 올리면 GitHub에서 자동으로 실행됨 |
| `pnpm db:migrate` | 스키마를 바꾼 뒤 마이그레이션 만들기 |
| `pnpm db:deploy` | 만들어 둔 마이그레이션을 개발용 DB에 적용 |

## 배포

화면은 Vercel, 서버는 Cloud Run(서울)에 따로 배포합니다. 둘 다 `main`에 병합하면 자동으로 배포됩니다. 새 마이그레이션은 서버가 켜질 때 운영 DB에 저절로 적용됩니다.

마이그레이션이 실패하면 새 버전으로 바뀌지 않고 켜져 있던 이전 버전이 계속 응답합니다. 하지만 이전 버전도 다시 켜질 때는 실패하므로, Cloud Run 로그에서 원인을 보고 바로 풀어야 합니다. DB를 확인한 뒤 실패 표시를 지우고(아래 명령), 고친 마이그레이션을 다시 병합합니다.

```sh
cd apps/api
DATABASE_URL='<운영 주소>' pnpm prisma migrate resolve --rolled-back <마이그레이션 이름>
```

### DB: 개발용과 운영용

Supabase 프로젝트를 둘로 나눕니다. 내 컴퓨터의 `.env`에는 개발용 주소만, Cloud Run에는 운영용 주소만 넣습니다. `pnpm db:migrate`와 `pnpm db:deploy`는 `.env`의 개발용 DB에만 적용됩니다.

### 서버: Cloud Run

[Cloud Run](https://console.cloud.google.com/run)에서 **저장소 연결(Connect repository)**을 누르고 **Cloud Build**로 이 저장소를 연결합니다. 결제 계정이 연결된 프로젝트여야 합니다.

| 항목 | 값 |
| --- | --- |
| 브랜치 | `^main$` |
| 빌드 유형 | Dockerfile, 소스 위치 `/Dockerfile` |
| 서비스 이름, 리전 | `reading-app`, `asia-northeast3 (서울)` |
| 인증 | 공개 액세스 허용 (로그인은 앱이 직접 확인) |
| 결제 | 요청 기반 |
| 인스턴스 수 | 최소 0, 최대 1 (틀린 초대 코드 횟수를 서버 메모리에 세므로 1개만 둠) |
| 메모리, CPU | 512MiB, 1 |

**변수 및 보안 비밀**에는 `apps/api/.env`의 값을 `PORT`만 빼고 넣습니다. `APP_URL`은 Vercel 주소입니다.

화면만 바꿨을 때 서버가 다시 배포되지 않게, [Cloud Build 트리거](https://console.cloud.google.com/cloud-build/triggers)의 **포함된 파일 필터**에 아래 값을 넣습니다.

```
apps/api/**
Dockerfile
.dockerignore
package.json
pnpm-lock.yaml
pnpm-workspace.yaml
```

### 푸시 알림: Cloud Scheduler

`.env.example`의 설명대로 만든 `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `PUSH_SECRET`을 Cloud Run에도 넣습니다. 그다음 [Cloud Scheduler](https://console.cloud.google.com/cloudscheduler)에서 작업을 하나 만듭니다. 결제 계정마다 작업 3개까지 무료입니다.

| 항목 | 값 |
| --- | --- |
| 빈도, 시간대 | `* * * * *` (1분마다), `Asia/Seoul` |
| 리전 | `asia-northeast3 (서울)` |
| 대상 유형, 메서드 | HTTP, POST |
| URL | `https://<Cloud Run 주소>/api/push/send` |
| HTTP 헤더 | 이름 `x-push-secret`, 값은 `PUSH_SECRET`과 같은 값 |
| 인증 헤더 | 없음 (서버가 위 헤더로 직접 확인) |

만든 뒤 작업의 메뉴에서 **강제 실행**을 눌러 마지막 실행 상태가 성공인지 봅니다.

내 컴퓨터에서는 저절로 오지 않으므로 직접 부릅니다.

```sh
curl -X POST -H "x-push-secret: <PUSH_SECRET 값>" http://localhost:3000/api/push/send
```

### DB 백업: Cloud Run 작업과 Cloud Storage

매일 새벽 4시에 DB 전체를 서울 리전의 비공개 버킷 `<프로젝트 ID>-backup`에 저장하고, 30일이 지난 파일은 지웁니다. 처음 한 번 [Cloud Shell](https://shell.cloud.google.com)에서 앱의 Cloud Run이 있는 프로젝트를 고르고 실행합니다. 물어보면 운영용 `DATABASE_URL`을 붙여 넣습니다.

```sh
gcloud config set project <프로젝트 ID>
git clone https://github.com/hitobi1014/reading-app.git && cd reading-app
bash scripts/backup/setup.sh
```

첫 백업까지 해 보고 버킷의 파일 목록을 보여 줍니다. DB 비밀번호를 바꾸면 다시 실행합니다. Cloud Scheduler 작업을 하나 더 쓰므로 푸시 알림과 합쳐 2개입니다(3개까지 무료).

**백업이 되살아나는지 확인하기.** 최근 백업을 임시로 띄운 빈 DB에 복원하고, 테이블마다 행의 수를 지금 DB와 나란히 로그에 남깁니다. 운영 DB는 읽기만 합니다. 결과는 [Cloud Run 작업](https://console.cloud.google.com/run/jobs)의 `db-backup` > 로그에서 봅니다. 한 달에 한 번은 실행합니다.

```sh
bash scripts/backup/check.sh
```

**실패하면 메일 받기.** 받을 이메일을 물어보고 [Cloud Monitoring 알림](https://console.cloud.google.com/monitoring/alerting)을 만든 다음, 일부러 한 번 실패시켜 메일이 오는지 보여 줍니다. 백업 작업이 실패하거나 예약 실행이 작업을 부르지 못했을 때 옵니다. 예약 작업을 일시중지하거나 지운 것은 알려 주지 않습니다.

```sh
bash scripts/backup/alert.sh
```

**실제로 되살리기.** Supabase에서 빈 프로젝트를 새로 만들고, 그 프로젝트의 Session pooler 주소(끝의 옵션은 `?sslmode=require`만)로 복원합니다. 그다음 Cloud Run의 `DATABASE_URL`을 새 주소로 바꾸고 `setup.sh`를 새 주소로 다시 실행합니다.

```sh
gcloud run jobs execute db-backup --region=asia-northeast3 --wait \
  --update-env-vars="^@@^TARGET=<새 DB 주소>" \
  --args='^@@^-c@@pg_restore --exit-on-error --schema=public --no-owner --dbname="$TARGET" /backup/<날짜>.dump'
```

### 화면: Vercel

[Vercel](https://vercel.com/new)에서 이 저장소를 가져오고 **Root Directory**를 `apps/web`으로 정합니다. 나머지는 자동으로 채워진 값(Vite)을 그대로 씁니다. 환경변수는 필요 없습니다.

`/api` 요청은 `apps/web/vercel.json`에 적힌 Cloud Run 주소로 전달됩니다. 서비스 이름이나 프로젝트를 바꾸면 이 주소도 고칩니다.

배포한 뒤 두 곳에 Vercel 주소를 넣어야 로그인됩니다.

1. Cloud Run의 `APP_URL`을 `https://<Vercel 주소>`로 바꿉니다. 끝에 `/`를 붙이지 않습니다.
2. [구글 클라이언트](https://console.cloud.google.com/auth/clients)의 승인된 리디렉션 URI에 `https://<Vercel 주소>/api/auth/google/callback`을 추가합니다. 개발용 `localhost` 주소는 그대로 둡니다.
