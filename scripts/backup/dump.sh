set -e
pg_dump --format=custom --schema=public --no-owner --no-acl --file=/tmp/db.dump "$DATABASE_URL"
FILE=/backup/$(TZ=KST-9 date +%F).dump
cp /tmp/db.dump "$FILE"
echo "백업했습니다: $FILE"
