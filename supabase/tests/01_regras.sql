-- Testes da migração: RLS, validação do agendamento pelo site, horários livres,
-- bloqueios, conflito de horário, comandas e horário editável.
-- Cada bloco falha com "FALHOU: ..." se algo não sair como esperado.
\set ON_ERROR_STOP on
set client_min_messages = notice;

-- Usuários de teste: um da equipe e um logado que NÃO é da equipe
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'equipe@teste.local'),
  ('00000000-0000-0000-0000-00000000000b', 'curioso@teste.local');
insert into public.user_roles (user_id, role) values ('00000000-0000-0000-0000-00000000000a', 'admin');

-- Datas de teste: próximos dias úteis (seg–sex) a partir de depois de amanhã
create table public._t (k text primary key, v text);
grant select on public._t to anon, authenticated;
insert into public._t
select 'd1', min(x::date)::text from generate_series(public.clinic_now()::date + 2, public.clinic_now()::date + 12, '1 day') x
where extract(isodow from x) between 1 and 5;
insert into public._t
select 'd2', min(x::date)::text from generate_series((select v::date + 1 from public._t where k = 'd1'), public.clinic_now()::date + 14, '1 day') x
where extract(isodow from x) between 1 and 5;
insert into public._t
select 'dom', min(x::date)::text from generate_series(public.clinic_now()::date + 1, public.clinic_now()::date + 8, '1 day') x
where extract(isodow from x) = 7;
insert into public._t select 'aval', id::text from public.procedures where name = 'Avaliação';
insert into public._t values ('hoje', public.clinic_now()::date::text), ('ontem', (public.clinic_now()::date - 1)::text), ('longe', (public.clinic_now()::date + 400)::text);

-- =====================================================================
-- A. Visitante do site (anon)
-- =====================================================================
set role anon;
select set_config('request.jwt.claim.sub', '', false);

do $$
declare n int; slots text[]; d date := (select v::date from public._t where k = 'd1');
        aval uuid := (select v::uuid from public._t where k = 'aval');
begin
  select count(*) into n from public.clinic_settings;
  if n <> 1 then raise exception 'FALHOU: anon deveria ler as configurações'; end if;
  select count(*) into n from public.business_hours;
  if n <> 7 then raise exception 'FALHOU: anon deveria ler o horário (7 dias), leu %', n; end if;
  select count(*) into n from public.procedures;
  if n <> 10 then raise exception 'FALHOU: anon deveria ver 10 serviços ativos, viu %', n; end if;

  slots := public.get_free_slots(d, aval);
  if not ('08:00' = any(slots) and '11:30' = any(slots) and '14:00' = any(slots) and '17:30' = any(slots)) then
    raise exception 'FALHOU: horários livres esperados ausentes: %', slots;
  end if;
  if '12:00' = any(slots) or '13:30' = any(slots) or '18:00' = any(slots) then
    raise exception 'FALHOU: almoço/fim do expediente não deveriam aparecer: %', slots;
  end if;
  if cardinality(slots) <> 16 then raise exception 'FALHOU: esperava 16 horários de 30 min, veio %', cardinality(slots); end if;
  raise notice 'ok A1 — leitura pública e horários livres (% horários)', cardinality(slots);
end $$;

-- leitura de dados pessoais: negada
do $$ begin
  perform 1 from public.appointments;
  raise exception 'FALHOU: anon leu agendamentos';
exception when insufficient_privilege then raise notice 'ok A2 — anon não lê agendamentos';
end $$;
do $$ begin
  perform 1 from public.patients;
  raise exception 'FALHOU: anon leu pacientes';
exception when insufficient_privilege then raise notice 'ok A3 — anon não lê pacientes';
end $$;
do $$ begin
  perform 1 from public.comandas;
  raise exception 'FALHOU: anon leu comandas';
exception when insufficient_privilege then raise notice 'ok A4 — anon não lê comandas';
end $$;
do $$ begin
  perform 1 from public.blocks;
  raise exception 'FALHOU: anon leu bloqueios';
exception when insufficient_privilege then raise notice 'ok A5 — anon não lê bloqueios';
end $$;

-- agendamento válido (o anon tenta forçar "confirmado": o banco grava "pendente")
insert into public.appointments (patient_name, phone, procedure_id, date, time, consent_at, status)
select 'Maria Teste', '(83) 9 9999-0001', (select v::uuid from public._t where k = 'aval'),
       (select v::date from public._t where k = 'd1'), '09:00', now(), 'confirmado';

do $$
declare slots text[]; d date := (select v::date from public._t where k = 'd1');
begin
  slots := public.get_free_slots(d, (select v::uuid from public._t where k = 'aval'));
  if '09:00' = any(slots) then raise exception 'FALHOU: 09:00 deveria sair dos livres'; end if;
  if not ('09:30' = any(slots)) then raise exception 'FALHOU: 09:30 deveria continuar livre'; end if;
  raise notice 'ok A6 — agendamento pelo site e horário removido dos livres';
end $$;

-- função auxiliar de teste: tenta inserir e devolve a mensagem de erro (ou 'OK')
reset role;
create or replace function public._try_book(_name text, _phone text, _date date, _time text, _consent boolean)
returns text language plpgsql as $$
begin
  insert into public.appointments (patient_name, phone, procedure_id, date, time, consent_at)
  values (_name, _phone, (select v::uuid from public._t where k = 'aval'), _date, _time::time,
          case when _consent then now() end);
  return 'OK';
exception when others then
  return sqlstate || ': ' || sqlerrm;
end $$;
grant execute on function public._try_book(text, text, date, text, boolean) to anon, authenticated;
set role anon;

do $$
declare r text; d date := (select v::date from public._t where k = 'd1');
begin
  r := public._try_book('João Teste', '83999990002', d, '09:00', true);
  if r not like '%acabou de ser reservado%' then raise exception 'FALHOU: horário ocupado deveria ser recusado: %', r; end if;
  r := public._try_book('João Teste', '83999990002', d, '09:15', true);
  if r not like '%fora do expediente%' then raise exception 'FALHOU: 09:15 fora da grade deveria ser recusado: %', r; end if;
  r := public._try_book('João Teste', '83999990002', d, '12:30', true);
  if r not like '%fora do expediente%' then raise exception 'FALHOU: almoço deveria ser recusado: %', r; end if;
  r := public._try_book('João Teste', '83999990002', d, '11:45', true);
  if r not like '%fora do expediente%' then raise exception 'FALHOU: 11:45 invade o almoço: %', r; end if;
  r := public._try_book('João Teste', '83999990002', d, '10:00', false);
  if r not like '%política de privacidade%' then raise exception 'FALHOU: sem consentimento deveria ser recusado: %', r; end if;
  r := public._try_book('Jo', '83999990002', d, '10:00', true);
  if r not like '%nome completo%' then raise exception 'FALHOU: nome curto deveria ser recusado: %', r; end if;
  r := public._try_book('João Teste', '8399', d, '10:00', true);
  if r not like '%WhatsApp válido%' then raise exception 'FALHOU: telefone inválido deveria ser recusado: %', r; end if;
  r := public._try_book('João Teste', '83999990002', (select v::date from public._t where k = 'ontem'), '10:00', true);
  if r not like '%Escolha uma data%' then raise exception 'FALHOU: data passada deveria ser recusada: %', r; end if;
  r := public._try_book('João Teste', '83999990002', (select v::date from public._t where k = 'longe'), '10:00', true);
  if r not like '%Escolha uma data%' then raise exception 'FALHOU: data longe demais deveria ser recusada: %', r; end if;
  r := public._try_book('João Teste', '83999990002', (select v::date from public._t where k = 'dom'), '10:00', true);
  if r not like '%fora do expediente%' then raise exception 'FALHOU: domingo deveria ser recusado: %', r; end if;
  raise notice 'ok A7 — validações do agendamento público';

  -- limite de 2 agendamentos futuros por telefone
  r := public._try_book('João Teste', '83999990002', d, '10:00', true);
  if r <> 'OK' then raise exception 'FALHOU: 1º agendamento do João deveria passar: %', r; end if;
  r := public._try_book('João Teste', '+55 83 99999-0002', d, '10:30', true);
  if r <> 'OK' then raise exception 'FALHOU: 2º agendamento do João deveria passar: %', r; end if;
  r := public._try_book('João Teste', '83999990002', d, '11:00', true);
  if r not like '%já tem agendamentos%' then raise exception 'FALHOU: 3º agendamento deveria passar do limite: %', r; end if;
  raise notice 'ok A8 — limite de agendamentos futuros por telefone';
end $$;

-- o visitante não altera nem apaga nada
do $$ begin
  update public.appointments set status = 'cancelado';
  raise exception 'FALHOU: anon alterou agendamento';
exception when insufficient_privilege then raise notice 'ok A9 — anon não altera agendamentos';
end $$;
do $$ begin
  perform public.save_schedule('{}'::jsonb, '[]'::jsonb);
  raise exception 'FALHOU: anon chamou save_schedule';
exception when insufficient_privilege then raise notice 'ok A10 — anon não muda o horário';
end $$;
do $$ begin
  update public.business_hours set is_open = false;
  raise exception 'FALHOU: anon alterou o horário';
exception when insufficient_privilege then raise notice 'ok A11 — anon não altera business_hours';
end $$;

-- =====================================================================
-- B. Usuário logado que NÃO é da equipe
-- =====================================================================
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
do $$
declare n int;
begin
  select count(*) into n from public.appointments;
  if n <> 0 then raise exception 'FALHOU: logado fora da equipe leu % agendamentos', n; end if;
  select count(*) into n from public.patients;
  if n <> 0 then raise exception 'FALHOU: logado fora da equipe leu % pacientes', n; end if;
  if public.is_team() then raise exception 'FALHOU: is_team() deveria ser falso'; end if;
  raise notice 'ok B1 — fora da equipe não vê nada';
end $$;
do $$ begin
  insert into public.procedures (name) values ('Invasor');
  raise exception 'FALHOU: logado fora da equipe criou serviço';
exception when insufficient_privilege then raise notice 'ok B2 — fora da equipe não cria serviço';
end $$;
do $$ begin
  insert into public.user_roles (user_id, role) values ('00000000-0000-0000-0000-00000000000b', 'admin');
  raise exception 'FALHOU: usuário se promoveu a admin';
exception when insufficient_privilege then raise notice 'ok B3 — ninguém se promove pela API';
end $$;
do $$ begin
  perform public.save_schedule('{}'::jsonb, '[]'::jsonb);
  raise exception 'FALHOU: fora da equipe salvou horário';
exception when insufficient_privilege then raise notice 'ok B4 — fora da equipe não salva horário';
end $$;

-- =====================================================================
-- C. Equipe (painel)
-- =====================================================================
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);

do $$
declare n int; st text; pid uuid;
begin
  if not public.is_team() then raise exception 'FALHOU: is_team() deveria ser verdadeiro'; end if;
  select count(*) into n from public.appointments;
  if n <> 3 then raise exception 'FALHOU: equipe deveria ver 3 agendamentos, viu %', n; end if;
  select status into st from public.appointments where phone = '83999990001';
  if st <> 'pendente' then raise exception 'FALHOU: agendamento do site deveria ficar pendente, ficou %', st; end if;
  select count(*) into n from public.patients;
  if n <> 2 then raise exception 'FALHOU: deveria haver 2 pacientes (por telefone), há %', n; end if;
  select patient_id into pid from public.appointments where phone = '83999990001';
  if pid is null then raise exception 'FALHOU: agendamento sem paciente ligado'; end if;
  raise notice 'ok C1 — equipe lê tudo, status forçado e pacientes criados pelo telefone';
end $$;

-- conflito: a equipe também não consegue sobrepor horários
do $$ begin
  insert into public.appointments (patient_name, phone, procedure_name, date, time, duration_min, status)
  values ('Encaixe', '83999990009', 'Consulta', (select v::date from public._t where k = 'd1'), '08:45', 30, 'confirmado');
  raise exception 'FALHOU: sobreposição 08:45–09:15 com 09:00 deveria falhar';
exception when exclusion_violation then raise notice 'ok C2 — sobreposição bloqueada pelo banco (23P01)';
end $$;

-- cancelar libera o horário; faltou também
do $$
declare d date := (select v::date from public._t where k = 'd1');
begin
  update public.appointments set status = 'cancelado' where phone = '83999990001';
  insert into public.appointments (patient_name, phone, procedure_name, date, time, duration_min, status)
  values ('Encaixe Painel', '83999990009', 'Consulta', d, '09:00', 60, 'confirmado');
  if not exists (select 1 from public.appointments where phone = '83999990009' and source = 'painel') then
    raise exception 'FALHOU: lançamento do painel deveria ter origem "painel"';
  end if;
  raise notice 'ok C3 — cancelar libera o horário; equipe lança encaixe de 60 min';
end $$;

-- bloqueios tiram horários; dia bloqueado e domingo ficam indisponíveis
insert into public.blocks (date, start_time, end_time, reason)
select v::date, '15:00', '16:00', 'Reunião' from public._t where k = 'd1';
insert into public.blocks (date, reason) select v::date, 'Congresso' from public._t where k = 'd2';

do $$
declare slots text[]; days date[]; d1 date := (select v::date from public._t where k = 'd1');
        d2 date := (select v::date from public._t where k = 'd2'); dom date := (select v::date from public._t where k = 'dom');
        aval uuid := (select v::uuid from public._t where k = 'aval');
begin
  slots := public.get_free_slots(d1, aval);
  if '15:00' = any(slots) or '15:30' = any(slots) then raise exception 'FALHOU: bloqueio 15–16h ignorado: %', slots; end if;
  if not ('14:30' = any(slots) and '16:00' = any(slots)) then raise exception 'FALHOU: vizinhos do bloqueio deveriam estar livres: %', slots; end if;
  if '09:00' = any(slots) or '09:30' = any(slots) then raise exception 'FALHOU: encaixe de 60 min (09–10h) ignorado: %', slots; end if;
  days := public.get_unavailable_days((select v::date from public._t where k = 'hoje'), (select v::date from public._t where k = 'hoje') + 20, aval);
  if not (d2 = any(days)) then raise exception 'FALHOU: dia bloqueado deveria estar indisponível'; end if;
  if not (dom = any(days)) then raise exception 'FALHOU: domingo deveria estar indisponível'; end if;
  if d1 = any(days) then raise exception 'FALHOU: dia com horários livres marcado como indisponível'; end if;
  raise notice 'ok C4 — bloqueios por faixa e por dia, domingos fechados';
end $$;

-- comanda: total calculado no banco e paciente ligado pelo telefone
do $$
declare c record;
begin
  insert into public.comandas (patient_name, phone, items, discount, payment_method, installments)
  values ('Maria Teste', '83 99999-0001',
          '[{"name":"Avaliação","qty":1,"unit_price":150},{"name":"Raio-X","qty":2,"unit_price":40.5}]'::jsonb,
          31, 'Pix', 6)
  returning * into c;
  if c.total <> 200 then raise exception 'FALHOU: total esperado 200 (231 − 31), veio %', c.total; end if;
  if c.installments <> 1 then raise exception 'FALHOU: Pix deveria ter 1 parcela'; end if;
  if c.patient_id is null then raise exception 'FALHOU: comanda sem paciente'; end if;
  if c.number < 1 then raise exception 'FALHOU: numeração da comanda'; end if;
  begin
    insert into public.comandas (patient_name, items) values ('Erro', '[{"name":"","qty":1,"unit_price":1}]');
    raise exception 'FALHOU: item sem nome deveria ser recusado';
  exception when raise_exception then
    if sqlerrm like 'FALHOU%' then raise; end if;
  end;
  raise notice 'ok C5 — comanda com total no banco (R$ %) e paciente ligado', c.total;
end $$;

-- horário editável: fechar o sábado e confirmar o horário
do $$
declare days date[]; sab date; conf boolean;
begin
  perform public.save_schedule(
    '{"slot_interval_min":30,"min_advance_min":120,"booking_window_days":60,"max_future_per_phone":2,"show_prices":false}'::jsonb,
    '[{"weekday":6,"is_open":false,"start_time":"08:00","end_time":"12:00","break_start":"","break_end":""}]'::jsonb);
  select hours_confirmed into conf from public.clinic_settings;
  if not conf then raise exception 'FALHOU: salvar o horário deveria confirmar o horário'; end if;
  select min(x::date) into sab from generate_series((select v::date from public._t where k = 'hoje') + 1, (select v::date from public._t where k = 'hoje') + 8, '1 day') x
  where extract(isodow from x) = 6;
  days := public.get_unavailable_days((select v::date from public._t where k = 'hoje'), (select v::date from public._t where k = 'hoje') + 10,
                                      (select v::uuid from public._t where k = 'aval'));
  if not (sab = any(days)) then raise exception 'FALHOU: sábado fechado deveria ficar indisponível'; end if;
  raise notice 'ok C6 — horário editado pelo painel vale na hora';
end $$;

-- serviço desativado some do site
update public.procedures set active = false where name = 'Ortodontia';
reset role;
set role anon;
select set_config('request.jwt.claim.sub', '', false);
do $$
declare n int;
begin
  select count(*) into n from public.procedures where name = 'Ortodontia';
  if n <> 0 then raise exception 'FALHOU: serviço inativo visível ao anon'; end if;
end $$;
reset role;
do $$
declare slots text[];
begin
  slots := public.get_free_slots((select v::date from public._t where k = 'd1'),
                                 (select id from public.procedures where name = 'Ortodontia'));
  if cardinality(slots) <> 0 then raise exception 'FALHOU: serviço inativo não deveria ter horários'; end if;
  raise notice 'ok C7 — serviço inativo sai do agendamento online';
end $$;

reset role;
drop function public._try_book(text, text, date, text, boolean);
