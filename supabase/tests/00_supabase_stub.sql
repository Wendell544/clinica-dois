-- Simula o mínimo do Supabase num Postgres comum, só para testar a migração localmente:
-- papéis anon/authenticated, esquema auth com auth.users e auth.uid() lendo o "JWT" da sessão.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;

create schema auth;
grant usage on schema auth to anon, authenticated;

create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique
);

create function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

grant execute on function auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated;
