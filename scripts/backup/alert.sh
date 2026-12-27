#!/usr/bin/env bash
# 백업이 실패하면 이메일을 받게 한다. setup.sh를 실행한 뒤 Cloud Shell에서 한 번 실행한다
set -euo pipefail
cd "$(dirname "$0")"

NAME="DB 백업 실패"
if [ -n "$(gcloud monitoring policies list --filter="displayName='$NAME'" --format='value(name)')" ]; then
  echo "이미 알림이 있습니다. 받을 주소는 https://console.cloud.google.com/monitoring/alerting/notifications 에서 바꾸세요."
  exit 0
fi

read -rp "알림을 받을 이메일: " EMAIL
gcloud services enable monitoring.googleapis.com logging.googleapis.com
CHANNEL=$(gcloud beta monitoring channels create --display-name="$NAME" --type=email \
  --channel-labels="email_address=$EMAIL" --format='value(name)')
gcloud monitoring policies create --policy-from-file=alert.json --notification-channels="$CHANNEL"
# 새 알림이 로그를 보기 시작할 때까지 조금 걸린다
sleep 120

echo "알림이 오는지 보려고 백업 작업을 일부러 한 번 실패시킵니다. DB와 백업 파일은 건드리지 않습니다."
gcloud run jobs execute db-backup --region=asia-northeast3 --wait --args='^@@^-c@@echo "알림 시험"; exit 1' || true
echo "몇 분 안에 '$NAME' 메일이 오면 끝입니다. 오지 않으면 스팸함도 확인하세요."
