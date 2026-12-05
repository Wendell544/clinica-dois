-- =====================================================================
--  Sorrir.com – Odontologia (São Bento – PB) · Banco de dados (Supabase)
--
--  Como usar:
--    • Supabase → SQL Editor → cole este arquivo inteiro → Run
--      (ou, com a Supabase CLI: `supabase link` e `supabase db push`).
--    • Depois cadastre a equipe (instruções no final do arquivo).
--
--  Segurança:
--    • RLS ligado em TODAS as tabelas.
--    • O visitante do site só: lê horário de funcionamento e serviços ativos, consulta
--      horários livres / dias indisponíveis (funções que devolvem só horários e datas,
--      nenhum dado de paciente) e cria um agendamento — validado aqui no banco.
--    • A equipe logada (tabela user_roles) administra tudo.
--    • Dois agendamentos no mesmo horário são impossíveis: restrição de exclusão
--      (appointments_no_overlap) sobre a faixa de horário de cada agendamento ativo.
--
--  Conteúdo:
--    1. Equipe (papéis) e função is_team()
--    2. Configurações da agenda e horário de funcionamento
--    3. Serviços
--    4. Pacientes
--    5. Agendamentos
--    6. Bloqueios
--    7. Comandas
--    8. Regras de agenda (horários livres, dias indisponíveis) e validação
--    9. RLS e permissões
--   10. Realtime
--   11. Dados iniciais (serviços e horário provisório)
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Equipe
-- ---------------------------------------------------------------------
create type public.app_role as enum ('admin', 'equipe');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

-- SECURITY DEFINER: consulta user_roles sem esbarrar na RLS (evita recursão nas policies)
create or replace function public.is_team()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()))
$$;

-- Função genérica para manter updated_at
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 2. Configurações da agenda (uma linha só) e horário de funcionamento
-- ---------------------------------------------------------------------
create table public.clinic_settings (
  id smallint primary key default 1 check (id = 1),
  slot_interval_min int not null default 30 check (slot_interval_min between 5 and 240),
  min_advance_min int not null default 120 check (min_advance_min between 0 and 10080),
  booking_window_days int not null default 60 check (booking_window_days between 1 and 365),
  max_future_per_phone int not null default 2 check (max_future_per_phone between 1 and 10),
  show_prices boolean not null default false,
  -- false até a clínica salvar o horário real no painel (o site mostra "[PREENCHER]")
  hours_confirmed boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.business_hours (
  weekday smallint primary key check (weekday between 0 and 6), -- 0 = domingo
  is_open boolean not null default false,
  start_time time(0) not null default '08:00',
  end_time time(0) not null default '18:00',
  break_start time(0),
  break_end time(0),
  updated_at timestamptz not null default now(),
  check (start_time < end_time),
  check ((break_start is null) = (break_end is null)),
  check (break_start is null or (break_start < break_end and break_start > start_time and break_end < end_time))
);

create trigger clinic_settings_touch before update on public.clinic_settings
  for each row execute function public.touch_updated_at();
create trigger business_hours_touch before update on public.business_hours
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- 3. Serviços (usados no agendamento online e nas comandas)
-- ---------------------------------------------------------------------
create table public.procedures (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  price numeric(10, 2) not null default 0 check (price >= 0),
  duration_min int not null default 30 check (duration_min between 5 and 600),
  active boolean not null default true, -- aparece no agendamento online
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 4. Pacientes (criados automaticamente pelo telefone a cada agendamento)
-- ---------------------------------------------------------------------
create table public.patients (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  phone text not null unique check (phone ~ '^[0-9]{10,11}$'),
  cpf text check (cpf is null or cpf ~ '^[0-9]{11}$'),
  birth_date date,
  notes text check (notes is null or char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index patients_name_idx on public.patients (lower(name));

create or replace function public.patients_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.name := btrim(regexp_replace(coalesce(new.name, ''), '\s+', ' ', 'g'));
  new.phone := regexp_replace(coalesce(new.phone, ''), '\D', '', 'g');
  if char_length(new.phone) in (12, 13) and left(new.phone, 2) = '55' then
    new.phone := substr(new.phone, 3);
  end if;
  new.cpf := nullif(regexp_replace(coalesce(new.cpf, ''), '\D', '', 'g'), '');
  new.notes := nullif(btrim(coalesce(new.notes, '')), '');
  new.updated_at := now();
  return new;
end;
$$;

create trigger patients_before_write before insert or update on public.patients
  for each row execute function public.patients_before_write();

-- ---------------------------------------------------------------------
-- 5. Agendamentos
-- ---------------------------------------------------------------------
create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid references public.patients on delete set null,
  patient_name text not null,
  phone text not null,
  procedure_id uuid references public.procedures on delete set null,
  procedure_name text not null default '',
  date date not null,
  time time(0) not null,
  duration_min int not null default 30 check (duration_min between 5 and 600),
  notes text,
  status text not null default 'pendente'
    check (status in ('pendente', 'confirmado', 'concluido', 'faltou', 'cancelado')),
  source text not null default 'site' check (source in ('site', 'painel')),
  -- quando o paciente aceitou a política de privacidade (LGPD) no site
  consent_at timestamptz,
  -- faixa ocupada [início, fim) — calculada pelo gatilho a partir de date + time + duration_min
  period tsrange not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- IMPOSSÍVEL dois agendamentos ativos se sobreporem (cancelado e faltou liberam o horário)
  constraint appointments_no_overlap exclude using gist (period with &&)
    where (status in ('pendente', 'confirmado', 'concluido'))
);

create index appointments_date_idx on public.appointments (date, time);
create index appointments_phone_idx on public.appointments (phone);
create index appointments_patient_idx on public.appointments (patient_id);

-- ---------------------------------------------------------------------
-- 6. Bloqueios de agenda (start/end nulos = dia inteiro)
-- ---------------------------------------------------------------------
create table public.blocks (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  start_time time(0),
  end_time time(0),
  reason text check (reason is null or char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  check ((start_time is null) = (end_time is null)),
  check (start_time is null or start_time < end_time),
  unique nulls not distinct (date, start_time, end_time)
);

create index blocks_date_idx on public.blocks (date);

-- ---------------------------------------------------------------------
-- 7. Comandas
-- ---------------------------------------------------------------------
create table public.comandas (
  id uuid primary key default gen_random_uuid(),
  number serial unique,
  appointment_id uuid references public.appointments on delete set null,
  patient_id uuid references public.patients on delete set null,
  patient_name text not null check (char_length(btrim(patient_name)) between 2 and 120),
  phone text,
  cpf text,
  -- [{ "procedure_id": uuid|null, "name": text, "qty": number, "unit_price": number }]
  items jsonb not null default '[]' check (jsonb_typeof(items) = 'array'),
  discount numeric(10, 2) not null default 0 check (discount >= 0),
  payment_method text not null default 'Pix'
    check (payment_method in ('Pix', 'Dinheiro', 'Cartão de débito', 'Cartão de crédito')),
  installments int not null default 1 check (installments between 1 and 24),
  notes text,
  total numeric(10, 2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index comandas_created_at_idx on public.comandas (created_at desc);
create index comandas_patient_idx on public.comandas (patient_id);

-- Valida os itens, calcula o total no próprio banco e liga a comanda ao paciente
create or replace function public.comandas_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  _subtotal numeric(12, 2);
begin
  if exists (
    select 1
    from jsonb_array_elements(new.items) as item
    where jsonb_typeof(item) <> 'object'
       or coalesce(btrim(item ->> 'name'), '') = ''
       or coalesce(item ->> 'qty', '') !~ '^[0-9]+(\.[0-9]+)?$'
       or coalesce(item ->> 'unit_price', '') !~ '^[0-9]+(\.[0-9]+)?$'
       or (item ->> 'qty')::numeric <= 0
  ) then
    raise exception 'Itens da comanda inválidos: informe nome, quantidade e valor de cada item.'
      using errcode = 'P0001';
  end if;

  select coalesce(sum(round((item ->> 'qty')::numeric * (item ->> 'unit_price')::numeric, 2)), 0)
    into _subtotal
    from jsonb_array_elements(new.items) as item;

  new.patient_name := btrim(regexp_replace(coalesce(new.patient_name, ''), '\s+', ' ', 'g'));
  new.phone := nullif(regexp_replace(coalesce(new.phone, ''), '\D', '', 'g'), '');
  if char_length(new.phone) in (12, 13) and left(new.phone, 2) = '55' then
    new.phone := substr(new.phone, 3);
  end if;
  new.cpf := nullif(regexp_replace(coalesce(new.cpf, ''), '\D', '', 'g'), '');
  new.discount := least(coalesce(new.discount, 0), _subtotal);
  new.total := greatest(_subtotal - new.discount, 0);
  new.updated_at := now();
  if new.payment_method <> 'Cartão de crédito' then
    new.installments := 1;
  end if;

  -- Paciente: o do agendamento, ou pelo telefone (cria o cadastro se ainda não existir)
  if new.appointment_id is not null then
    select a.patient_id into new.patient_id from public.appointments a where a.id = new.appointment_id;
  end if;
  if new.patient_id is null and new.phone is not null and char_length(new.phone) between 10 and 11 then
    insert into public.patients (name, phone, cpf) values (new.patient_name, new.phone, new.cpf)
      on conflict (phone) do nothing;
    select p.id into new.patient_id from public.patients p where p.phone = new.phone;
  end if;
  return new;
end;
$$;

create trigger comandas_before_write
  before insert or update on public.comandas
  for each row execute function public.comandas_before_write();

-- ---------------------------------------------------------------------
-- 8. Regras de agenda (espelham src/lib/schedule.ts)
-- ---------------------------------------------------------------------

-- "Agora" no fuso da clínica (Paraíba: UTC-3, sem horário de verão)
create or replace function public.clinic_now()
returns timestamp
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'America/Fortaleza')
$$;

-- Todos os inícios possíveis num dia para um serviço de _duration minutos:
-- do início ao fim do expediente, de slot_interval_min em slot_interval_min, sem encostar no almoço
create or replace function public.clinic_candidate_slots(_date date, _duration int)
returns setof time
language sql
stable
security definer
set search_path = ''
as $$
  select gs::time
  from public.business_hours h
  cross join public.clinic_settings s
  cross join lateral generate_series(
    _date + h.start_time,
    _date + h.end_time - make_interval(mins => greatest(_duration, 5)),
    make_interval(mins => s.slot_interval_min)
  ) as gs
  where s.id = 1
    and h.weekday = extract(dow from _date)::int
    and h.is_open
    and (
      h.break_start is null
      or not (gs::time < h.break_end and (gs + make_interval(mins => greatest(_duration, 5)))::time > h.break_start)
    )
$$;

-- Faixas ocupadas de um dia (agendamentos ativos + bloqueios) — uso interno
create or replace function public.clinic_busy_ranges(_date date)
returns setof tsrange
language sql
stable
security definer
set search_path = ''
as $$
  select a.period
  from public.appointments a
  where a.date = _date and a.status in ('pendente', 'confirmado', 'concluido')
  union all
  select case
           when b.start_time is null then tsrange(_date::timestamp, (_date + 1)::timestamp, '[)')
           else tsrange(_date + b.start_time, _date + b.end_time, '[)')
         end
  from public.blocks b
  where b.date = _date
$$;

-- Horários livres de um dia para um serviço (PÚBLICO): devolve só horários "HH:MM"
create or replace function public.get_free_slots(_date date, _procedure_id uuid)
returns text[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  _duration int;
  _now timestamp := public.clinic_now();
  _min_start timestamp;
  _window int;
begin
  select p.duration_min into _duration
  from public.procedures p
  where p.id = _procedure_id and p.active;
  if _duration is null then
    return '{}';
  end if;

  select _now + make_interval(mins => s.min_advance_min), s.booking_window_days
    into _min_start, _window
  from public.clinic_settings s
  where s.id = 1;

  if _date < _now::date or _date > _now::date + _window then
    return '{}';
  end if;

  return coalesce((
    select array_agg(to_char(c.slot, 'HH24:MI') order by c.slot)
    from public.clinic_candidate_slots(_date, _duration) as c(slot)
    where _date + c.slot >= _min_start
      and not exists (
        select 1
        from public.clinic_busy_ranges(_date) as r(busy)
        where r.busy && tsrange(_date + c.slot, _date + c.slot + make_interval(mins => _duration), '[)')
      )
  ), '{}');
end;
$$;

-- Dias sem nenhum horário livre (fechados, bloqueados ou lotados) num intervalo (máx. 120 dias)
create or replace function public.get_unavailable_days(_from date, _to date, _procedure_id uuid)
returns date[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(g.d::date order by g.d), '{}'::date[])
  from generate_series(_from, least(_to, _from + 120), interval '1 day') as g(d)
  where cardinality(public.get_free_slots(g.d::date, _procedure_id)) = 0
$$;

-- Validação e normalização de todo agendamento.
-- Do site (visitante): tudo é conferido aqui. Da equipe: dados livres, mas o horário
-- continua protegido pela restrição de exclusão (nada de dois pacientes no mesmo horário).
create or replace function public.appointments_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  _team boolean := public.is_team();
  _now timestamp := public.clinic_now();
  _s public.clinic_settings%rowtype;
  _proc_name text;
  _proc_duration int;
  _future int;
begin
  -- Normalização (vale para todos)
  new.patient_name := btrim(regexp_replace(coalesce(new.patient_name, ''), '\s+', ' ', 'g'));
  new.phone := regexp_replace(coalesce(new.phone, ''), '\D', '', 'g');
  if char_length(new.phone) in (12, 13) and left(new.phone, 2) = '55' then
    new.phone := substr(new.phone, 3);
  end if;
  new.notes := nullif(btrim(coalesce(new.notes, '')), '');
  new.updated_at := now();

  if not _team then
    -- ------------------------- agendamento pelo site -------------------------
    if tg_op <> 'INSERT' then
      raise exception 'Operação não permitida.' using errcode = '42501';
    end if;

    select * into _s from public.clinic_settings where id = 1;
    new.status := 'pendente';
    new.source := 'site';
    new.created_at := now();
    new.patient_id := null;

    if new.consent_at is null then
      raise exception 'Para agendar, aceite a política de privacidade.' using errcode = 'P0001';
    end if;
    new.consent_at := now();

    if char_length(new.patient_name) not between 3 and 120 then
      raise exception 'Informe seu nome completo.' using errcode = 'P0001';
    end if;
    if char_length(new.phone) not between 10 and 11 then
      raise exception 'Informe um WhatsApp válido com DDD.' using errcode = 'P0001';
    end if;
    if new.notes is not null and char_length(new.notes) > 500 then
      raise exception 'A observação deve ter no máximo 500 caracteres.' using errcode = 'P0001';
    end if;

    select p.name, p.duration_min into _proc_name, _proc_duration
    from public.procedures p
    where p.id = new.procedure_id and p.active;
    if _proc_name is null then
      raise exception 'Este serviço não está disponível para agendamento online.' using errcode = 'P0001';
    end if;
    new.procedure_name := _proc_name;
    new.duration_min := _proc_duration;

    if new.date < _now::date or new.date > _now::date + _s.booking_window_days then
      raise exception 'Escolha uma data entre hoje e os próximos % dias.', _s.booking_window_days
        using errcode = 'P0001';
    end if;

    if not exists (
      select 1 from public.clinic_candidate_slots(new.date, new.duration_min) as c(slot) where c.slot = new.time
    ) then
      raise exception 'Horário fora do expediente da clínica.' using errcode = 'P0001', hint = 'slot_unavailable';
    end if;

    if new.date + new.time < _now + make_interval(mins => _s.min_advance_min) then
      raise exception 'Este horário já passou ou está muito próximo. Escolha outro horário.'
        using errcode = 'P0001', hint = 'slot_unavailable';
    end if;

    if not (to_char(new.time, 'HH24:MI') = any (public.get_free_slots(new.date, new.procedure_id))) then
      raise exception 'Este horário acabou de ser reservado. Escolha outro horário.'
        using errcode = 'P0001', hint = 'slot_taken';
    end if;

    select count(*) into _future
    from public.appointments a
    where a.phone = new.phone and a.status in ('pendente', 'confirmado') and a.date >= _now::date;
    if _future >= _s.max_future_per_phone then
      raise exception 'Você já tem agendamentos marcados. Para outro horário, fale com a clínica pelo WhatsApp.'
        using errcode = 'P0001', hint = 'limit';
    end if;
  else
    -- ------------------------- lançamento pela equipe ------------------------
    if new.procedure_id is not null and coalesce(btrim(new.procedure_name), '') in ('', '-') then
      select p.name into new.procedure_name from public.procedures p where p.id = new.procedure_id;
    end if;
    if coalesce(btrim(new.procedure_name), '') = '' then
      new.procedure_name := 'Consulta';
    end if;
    if char_length(new.patient_name) not between 2 and 120 then
      raise exception 'Informe o nome do paciente.' using errcode = 'P0001';
    end if;
    if char_length(new.phone) not between 10 and 11 then
      raise exception 'Informe um telefone válido com DDD.' using errcode = 'P0001';
    end if;
    if tg_op = 'INSERT' then
      new.source := 'painel';
    end if;
  end if;

  new.period := tsrange(
    new.date + new.time,
    new.date + new.time + make_interval(mins => new.duration_min),
    '[)'
  );

  -- Paciente: encontra (ou cria) o cadastro pelo telefone, sem sobrescrever quem já existe
  if tg_op = 'INSERT' or new.phone is distinct from old.phone or new.patient_id is null then
    insert into public.patients (name, phone) values (new.patient_name, new.phone)
      on conflict (phone) do nothing;
    select p.id into new.patient_id from public.patients p where p.phone = new.phone;
  end if;

  return new;
end;
$$;

create trigger appointments_before_write
  before insert or update on public.appointments
  for each row execute function public.appointments_before_write();

-- Salva configurações + horário da semana numa operação só (painel → Horários)
create or replace function public.save_schedule(_settings jsonb, _days jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  _day jsonb;
begin
  if not public.is_team() then
    raise exception 'Você não tem permissão para esta ação.' using errcode = '42501';
  end if;

  update public.clinic_settings set
    slot_interval_min = (_settings ->> 'slot_interval_min')::int,
    min_advance_min = (_settings ->> 'min_advance_min')::int,
    booking_window_days = (_settings ->> 'booking_window_days')::int,
    max_future_per_phone = (_settings ->> 'max_future_per_phone')::int,
    show_prices = coalesce((_settings ->> 'show_prices')::boolean, false),
    hours_confirmed = true
  where id = 1;

  for _day in select * from jsonb_array_elements(_days) loop
    update public.business_hours set
      is_open = (_day ->> 'is_open')::boolean,
      start_time = (_day ->> 'start_time')::time,
      end_time = (_day ->> 'end_time')::time,
      break_start = nullif(_day ->> 'break_start', '')::time,
      break_end = nullif(_day ->> 'break_end', '')::time
    where weekday = (_day ->> 'weekday')::int;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- 9. RLS e permissões
-- ---------------------------------------------------------------------
alter table public.user_roles enable row level security;
alter table public.clinic_settings enable row level security;
alter table public.business_hours enable row level security;
alter table public.procedures enable row level security;
alter table public.patients enable row level security;
alter table public.appointments enable row level security;
alter table public.blocks enable row level security;
alter table public.comandas enable row level security;

-- user_roles: cada um lê só os próprios papéis. Papéis são dados SOMENTE pelo SQL Editor.
create policy "user_roles: ler os próprios papéis"
  on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()));

-- Horário de funcionamento e configurações: leitura pública (não há dado pessoal), edição da equipe
create policy "clinic_settings: leitura pública"
  on public.clinic_settings for select to anon, authenticated
  using (true);
create policy "clinic_settings: equipe edita"
  on public.clinic_settings for update to authenticated
  using ((select public.is_team())) with check ((select public.is_team()));

create policy "business_hours: leitura pública"
  on public.business_hours for select to anon, authenticated
  using (true);
create policy "business_hours: equipe edita"
  on public.business_hours for update to authenticated
  using ((select public.is_team())) with check ((select public.is_team()));

-- Serviços: o site lê só os ativos; a equipe faz tudo
create policy "procedures: leitura pública dos ativos"
  on public.procedures for select to anon, authenticated
  using (active or (select public.is_team()));
create policy "procedures: equipe cria"
  on public.procedures for insert to authenticated
  with check ((select public.is_team()));
create policy "procedures: equipe edita"
  on public.procedures for update to authenticated
  using ((select public.is_team())) with check ((select public.is_team()));
create policy "procedures: equipe exclui"
  on public.procedures for delete to authenticated
  using ((select public.is_team()));

-- Agendamentos: o visitante só INSERE (validado pelo gatilho); ler/editar/excluir só a equipe
create policy "appointments: site agenda"
  on public.appointments for insert to anon, authenticated
  with check (status = 'pendente' or (select public.is_team()));
create policy "appointments: equipe lê"
  on public.appointments for select to authenticated
  using ((select public.is_team()));
create policy "appointments: equipe edita"
  on public.appointments for update to authenticated
  using ((select public.is_team())) with check ((select public.is_team()));
create policy "appointments: equipe exclui"
  on public.appointments for delete to authenticated
  using ((select public.is_team()));

-- Pacientes, bloqueios e comandas: somente a equipe
create policy "patients: somente equipe"
  on public.patients for all to authenticated
  using ((select public.is_team())) with check ((select public.is_team()));
create policy "blocks: somente equipe"
  on public.blocks for all to authenticated
  using ((select public.is_team())) with check ((select public.is_team()));
create policy "comandas: somente equipe"
  on public.comandas for all to authenticated
  using ((select public.is_team())) with check ((select public.is_team()));

-- Privilégios mínimos (a RLS continua valendo por cima disso)
revoke all on
  public.user_roles, public.clinic_settings, public.business_hours, public.procedures,
  public.patients, public.appointments, public.blocks, public.comandas
  from anon, authenticated;
grant select on public.clinic_settings, public.business_hours, public.procedures to anon, authenticated;
grant insert on public.appointments to anon, authenticated;
grant select on public.user_roles to authenticated;
grant update on public.clinic_settings, public.business_hours to authenticated;
grant insert, update, delete on public.procedures to authenticated;
grant select, update, delete on public.appointments to authenticated;
grant select, insert, update, delete on public.patients, public.blocks, public.comandas to authenticated;
grant usage, select on sequence public.comandas_number_seq to authenticated;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_team() to anon, authenticated;
grant execute on function public.get_free_slots(date, uuid) to anon, authenticated;
grant execute on function public.get_unavailable_days(date, date, uuid) to anon, authenticated;
grant execute on function public.save_schedule(jsonb, jsonb) to authenticated;

-- ---------------------------------------------------------------------
-- 10. Realtime: a agenda do painel recebe novos agendamentos ao vivo (respeita a RLS)
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.appointments;
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- 11. Dados iniciais
-- ---------------------------------------------------------------------
-- Configurações padrão: horários a cada 30 min, 2 h de antecedência, até 60 dias à frente,
-- no máximo 2 agendamentos futuros por telefone, preços escondidos.
insert into public.clinic_settings (id) values (1) on conflict (id) do nothing;

-- Horário PROVISÓRIO (a clínica ainda não informou o real). Enquanto ninguém salvar o
-- horário no painel, hours_confirmed = false e o site mostra "[PREENCHER]" no lugar.
insert into public.business_hours (weekday, is_open, start_time, end_time, break_start, break_end)
values
  (0, false, '08:00', '12:00', null, null),
  (1, true, '08:00', '18:00', '12:00', '14:00'),
  (2, true, '08:00', '18:00', '12:00', '14:00'),
  (3, true, '08:00', '18:00', '12:00', '14:00'),
  (4, true, '08:00', '18:00', '12:00', '14:00'),
  (5, true, '08:00', '18:00', '12:00', '14:00'),
  (6, true, '08:00', '12:00', null, null)
on conflict (weekday) do nothing;

-- Serviços do perfil (@sorrirpontocomsb). Duração = avaliação de 30 min (provisória);
-- preços em 0 até a clínica informar (o site não mostra preços).
insert into public.procedures (name, price, duration_min, sort_order)
select v.name, 0, 30, v.sort_order
from (
  values
    ('Avaliação', 1),
    ('Implantes dentários', 2),
    ('Reabilitação oral', 3),
    ('Próteses', 4),
    ('Clareamento dental', 5),
    ('Ortodontia', 6),
    ('Harmonização orofacial', 7),
    ('Tratamento de canal', 8),
    ('Odontologia infantil', 9),
    ('Prevenção e saúde bucal', 10)
) as v(name, sort_order)
where not exists (select 1 from public.procedures);

-- =====================================================================
--  EQUIPE (quem pode entrar no painel)
--  1) Supabase → Authentication → Users → "Add user" → e-mail e senha
--     (marque "Auto Confirm User").
--  2) Rode no SQL Editor, trocando o e-mail:
--
--     insert into public.user_roles (user_id, role)
--     select id, 'admin' from auth.users where email = 'seu-email@exemplo.com';
--
--     (para outras pessoas da equipe, use 'equipe' no lugar de 'admin')
--  3) Em Authentication → Sign In / Providers, DESATIVE "Allow new users to sign up":
--     ninguém cria conta pelo site.
-- =====================================================================
