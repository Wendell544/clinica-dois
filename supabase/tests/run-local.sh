#!/usr/bin/env bash
# Testa a migração num Postgres local e descartável (não precisa do Supabase).
# Uso: npm run db:test   (requer Postgres 15+ instalado: initdb, pg_ctl e psql no PATH ou em /usr/lib/postgresql/*/bin)
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
PGBIN="$(dirname "$(command -v initdb 2>/dev/null || ls -d /usr/lib/postgresql/*/bin/initdb | sort -V | tail -1)")"
PORT="${PGPORT_TEST:-54329}"
WORK="$(mktemp -d)"
RUN_AS=()
if [ "$(id -u)" = "0" ]; then
  # o Postgres não roda como root: usa o usuário "postgres"
  chown postgres "$WORK"
  RUN_AS=(sudo -u postgres)
  command -v sudo >/dev/null 2>&1 || RUN_AS=(su postgres -s /bin/bash -c)
fi

run() {
  if [ "${RUN_AS[0]:-}" = "su" ]; then "${RUN_AS[@]}" "$(printf '%q ' "$@")"; else "${RUN_AS[@]}" "$@"; fi
}

cleanup() {
  run "$PGBIN/pg_ctl" -D "$WORK/data" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap cleanup EXIT

echo "→ criando Postgres temporário ($("$PGBIN/postgres" --version))"
run "$PGBIN/initdb" -D "$WORK/data" -U postgres -A trust --locale=C.UTF-8 -E UTF8 >/dev/null
run "$PGBIN/pg_ctl" -D "$WORK/data" -o "-p $PORT -k $WORK -c listen_addresses=''" -l "$WORK/log" -w start >/dev/null

PSQL=(run "$PGBIN/psql" -h "$WORK" -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -q -X)

echo "→ aplicando a simulação do Supabase e a migração"
"${PSQL[@]}" -f "$HERE/00_supabase_stub.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do
  "${PSQL[@]}" -f "$f"
done

echo "→ rodando os testes de regras (RLS, agendamento, bloqueios, comandas, horário)"
if ! "${PSQL[@]}" -f "$HERE/01_regras.sql" >"$WORK/regras.out" 2>&1; then sed -n "s/^psql:[^ ]* NOTICE:  /  /p; s/^NOTICE:  /  /p" "$WORK/regras.out"; grep -E "ERROR|FALHOU" "$WORK/regras.out"; exit 1; fi
sed -n "s/^psql:[^ ]* NOTICE:  /  /p; s/^NOTICE:  /  /p" "$WORK/regras.out"

echo "→ teste de concorrência: duas pessoas reservam o mesmo horário ao mesmo tempo"
SLOT_SQL="select public.clinic_now()::date + (s.n) as d from generate_series(21, 30) s(n) where extract(isodow from public.clinic_now()::date + s.n) between 1 and 5 limit 1"
DAY=$("${PSQL[@]}" -At -c "$SLOT_SQL")
PROC=$("${PSQL[@]}" -At -c "select id from public.procedures where name = 'Avaliação'")
INSERT="insert into public.appointments (patient_name, phone, procedure_id, date, time, consent_at) values ('Pessoa %s', '8398888000%s', '$PROC', '$DAY', '16:30', now());"
A_SQL="set role anon; begin; $(printf "$INSERT" A 1) select pg_sleep(1.5); commit;"
B_SQL="set role anon; begin; $(printf "$INSERT" B 2) commit;"
( set +e; "${PSQL[@]}" -c "$A_SQL" >"$WORK/a.out" 2>&1; echo $? >"$WORK/a.code" ) &
sleep 0.4
( set +e; "${PSQL[@]}" -c "$B_SQL" >"$WORK/b.out" 2>&1; echo $? >"$WORK/b.code" ) &
wait
COUNT=$("${PSQL[@]}" -At -c "select count(*) from public.appointments where date = '$DAY' and time = '16:30' and status <> 'cancelado'")
if [ "$(cat "$WORK/a.code")" = "0" ] && [ "$(cat "$WORK/b.code")" != "0" ] && [ "$COUNT" = "1" ]; then
  echo "  ok D1 — só uma reserva entrou; a outra recebeu: $(grep -o 'ERROR:.*' "$WORK/b.out" | head -1)"
else
  echo "  FALHOU D1 — A=$(cat "$WORK/a.code") B=$(cat "$WORK/b.code") reservas=$COUNT"
  cat "$WORK/a.out" "$WORK/b.out"
  exit 1
fi

echo "✓ banco aprovado em todos os testes"
