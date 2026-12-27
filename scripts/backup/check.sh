#!/usr/bin/env bash
# 가장 최근 백업을 잠깐 띄운 빈 DB에 복원하고, 테이블마다 행의 수를 지금 DB와 비교해 로그에 남긴다. 운영 DB는 읽기만 한다
set -euo pipefail
cd "$(dirname "$0")"
gcloud run jobs execute db-backup --region=asia-northeast3 --args="^@@^-c@@$(cat restore-check.sh)" --wait
