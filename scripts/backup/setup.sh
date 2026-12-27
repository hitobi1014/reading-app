#!/usr/bin/env bash
# 매일 새벽 4시에 DB 전체를 Cloud Storage에 백업하는 작업을 만든다. Cloud Shell에서 한 번 실행한다
# 다시 실행하면 이미 있는 것은 그대로 두고, 작업의 설정과 DB 주소만 새로 바꾼다
set -euo pipefail
cd "$(dirname "$0")"

REGION=asia-northeast3
PROJECT=$(gcloud config get-value project 2>/dev/null)
if [ -z "$PROJECT" ]; then
  echo "먼저 프로젝트를 고르세요: gcloud config set project <프로젝트 ID>" >&2
  exit 1
fi
BUCKET="$PROJECT-backup"
ACCOUNT="db-backup@$PROJECT.iam.gserviceaccount.com"

read -rsp "DATABASE_URL (Session pooler 주소, 입력해도 보이지 않아요): " DATABASE_URL
echo
case $DATABASE_URL in
  postgres*://*:5432/*) ;;
  *) echo "포트가 5432인 Session pooler 주소를 따옴표 없이 넣어 주세요." >&2; exit 1 ;;
esac
# 앱의 주소 끝에 붙은 uselibpqcompat 옵션은 pg_dump가 모른다
DATABASE_URL="${DATABASE_URL%%\?*}?sslmode=require"

gcloud services enable run.googleapis.com cloudscheduler.googleapis.com storage.googleapis.com iam.googleapis.com

gcloud storage buckets describe "gs://$BUCKET" >/dev/null 2>&1 ||
  gcloud storage buckets create "gs://$BUCKET" --location="$REGION" --uniform-bucket-level-access --public-access-prevention
# 계정을 삭제한 사람의 기록이 백업에도 30일 넘게 남지 않게, 휴지통(soft delete)까지 끈다
gcloud storage buckets update "gs://$BUCKET" --lifecycle-file=lifecycle.json --clear-soft-delete

# 이 계정은 백업 버킷에 쓰고 백업 작업을 실행하는 것만 할 수 있다
gcloud iam service-accounts describe "$ACCOUNT" >/dev/null 2>&1 || {
  gcloud iam service-accounts create db-backup --display-name="DB backup"
  # 만든 계정이 권한을 줄 수 있을 때까지 조금 걸린다
  sleep 15
}
gcloud storage buckets add-iam-policy-binding "gs://$BUCKET" --member="serviceAccount:$ACCOUNT" --role=roles/storage.objectUser >/dev/null

# 도중에 실패한 파일이 백업으로 남지 않게, 다 받은 뒤에 버킷으로 옮긴다
gcloud run jobs deploy db-backup --region="$REGION" --image=docker.io/library/postgres:18-alpine \
  --service-account="$ACCOUNT" --max-retries=1 --task-timeout=10m --memory=512Mi \
  --set-env-vars="^|^DATABASE_URL=$DATABASE_URL" \
  --clear-volumes --add-volume="mount-path=/backup,type=cloud-storage,bucket=$BUCKET" \
  --command=sh --args="^@@^-c@@$(cat dump.sh)"
gcloud run jobs add-iam-policy-binding db-backup --region="$REGION" --member="serviceAccount:$ACCOUNT" --role=roles/run.invoker >/dev/null

gcloud scheduler jobs describe db-backup --location="$REGION" >/dev/null 2>&1 ||
  gcloud scheduler jobs create http db-backup --location="$REGION" --schedule="0 4 * * *" --time-zone=Asia/Seoul \
    --uri="https://run.googleapis.com/v2/projects/$PROJECT/locations/$REGION/jobs/db-backup:run" --http-method=POST \
    --oauth-service-account-email="$ACCOUNT"

echo "첫 백업을 해 봅니다."
gcloud run jobs execute db-backup --region="$REGION" --wait
gcloud storage ls --long "gs://$BUCKET"
