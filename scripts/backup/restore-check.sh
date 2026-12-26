set -e
FILE=$(ls /backup/*.dump | tail -1)
install -d -o postgres /tmp/pg
cp "$FILE" /tmp/pg/db.dump
# PostgreSQL은 root로 실행할 수 없다
gosu postgres initdb --pgdata=/tmp/pg/data >/dev/null
gosu postgres pg_ctl --pgdata=/tmp/pg/data --wait --log=/tmp/pg/log start >/dev/null
RESTORED=postgresql://postgres@localhost/postgres
pg_restore --exit-on-error --clean --if-exists --no-owner --dbname="$RESTORED" /tmp/pg/db.dump
COUNTS="select table_name, (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from public.%I', table_name), false, true, '')))[1]
  from information_schema.tables where table_schema = 'public' order by table_name collate \"C\""
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -AtF ' ' -c "$COUNTS" >/tmp/now
psql "$RESTORED" -v ON_ERROR_STOP=1 -AtF ' ' -c "$COUNTS" >/tmp/backup
test -s /tmp/backup
echo "$FILE 복원 성공 (테이블, 지금 행의 수, 백업 행의 수)"
awk 'NR == FNR { backup[$1] = $2; next } { print $1, $2, $1 in backup ? backup[$1] : "없음" }' /tmp/backup /tmp/now
