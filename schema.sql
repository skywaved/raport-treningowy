-- Baza dla aplikacji trener / podopieczny (Supabase, Postgres).
-- Wklej całość w SQL Editor i uruchom raz.
--
-- Kto co widzi:
--   trener        tylko swoich podopiecznych, ich wpisy czyta, plan i notatki pisze
--   podopieczny   tylko siebie, wpisy pisze, plan czyta
--   bez logowania nic
-- Podopieczny loguje się linkiem. Link zawiera losowy klucz (122 bity), który
-- wiąże anonimową sesję telefonu z jego kartą. Nowy link odcina stare urządzenia.

create schema if not exists app;
revoke all on schema app from public;
grant usage on schema app to authenticated;

/* ---------- tabele ---------- */
create table public.trainers (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now()
);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null default auth.uid() references public.trainers (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  color text not null default 'morze' check (char_length(color) <= 20),
  plan jsonb not null default '{}' check (jsonb_typeof(plan) = 'object' and pg_column_size(plan) < 8000),
  archived boolean not null default false,
  seen_t timestamptz,
  seen_c timestamptz,
  created_at timestamptz not null default now()
);
create index on public.clients (trainer_id);

create table public.client_keys (
  client_id uuid primary key references public.clients (id) on delete cascade,
  token text not null unique
);

create table public.client_devices (
  user_id uuid primary key references auth.users (id) on delete cascade,
  client_id uuid not null references public.clients (id) on delete cascade,
  added_at timestamptz not null default now()
);
create index on public.client_devices (client_id);

create table public.days (
  client_id uuid not null references public.clients (id) on delete cascade,
  day date not null,
  k integer check (k between 0 and 20000),
  p integer check (p between 0 and 1000),
  w numeric(5, 1) check (w between 20 and 400),
  s jsonb not null default '[]' check (jsonb_typeof(s) = 'array' and pg_column_size(s) < 2000),
  m jsonb not null default '[]' check (jsonb_typeof(m) = 'array' and pg_column_size(m) < 16000),
  primary key (client_id, day)
);

create table public.weeks (
  client_id uuid not null references public.clients (id) on delete cascade,
  day date not null,
  v jsonb not null default '{}' check (jsonb_typeof(v) = 'object' and pg_column_size(v) < 6000),
  primary key (client_id, day)
);

create table public.measures (
  client_id uuid not null references public.clients (id) on delete cascade,
  day date not null,
  v jsonb not null default '{}' check (jsonb_typeof(v) = 'object' and pg_column_size(v) < 2000),
  primary key (client_id, day)
);

-- przepisy i własne produkty podopiecznego
create table public.foods (
  client_id uuid not null references public.clients (id) on delete cascade,
  id uuid not null,
  v jsonb not null check (jsonb_typeof(v) = 'object' and pg_column_size(v) < 16000),
  primary key (client_id, id)
);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  by text not null check (by in ('t', 'c')),
  body text not null check (char_length(body) between 1 and 2000),
  day date,
  at timestamptz not null default now()
);
create index on public.notes (client_id, at);

/* ---------- kim jestem ---------- */
create function app.my_client() returns uuid
language sql stable security definer set search_path = '' as $$
  select d.client_id from public.client_devices d
  join public.clients c on c.id = d.client_id
  where d.user_id = auth.uid() and not c.archived
$$;

create function app.my_trainer() returns uuid
language sql stable security definer set search_path = '' as $$
  select c.trainer_id from public.clients c where c.id = app.my_client()
$$;

create function app.coaches(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.clients x where x.id = c and x.trainer_id = auth.uid())
$$;

revoke all on all functions in schema app from public;
grant execute on function app.my_client(), app.my_trainer(), app.coaches(uuid) to authenticated;

/* ---------- link logowania ---------- */
create function app.make_key() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.client_keys (client_id, token)
  values (new.id, replace(gen_random_uuid()::text, '-', ''));
  return new;
end $$;
revoke all on function app.make_key() from public;
create trigger make_key after insert on public.clients for each row execute function app.make_key();

-- Telefon podopiecznego oddaje klucz z linku i zostaje przypisany do karty.
create function public.claim_link(t text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare c uuid; u uuid := auth.uid();
begin
  if u is null then raise exception 'brak sesji'; end if;
  if exists (select 1 from public.trainers where id = u) then raise exception 'konto trenera'; end if;
  select k.client_id into c from public.client_keys k
    join public.clients x on x.id = k.client_id
    where k.token = t and not x.archived;
  if c is null then return null; end if;
  insert into public.client_devices (user_id, client_id) values (u, c)
    on conflict (user_id) do update set client_id = excluded.client_id, added_at = now();
  return c;
end $$;

-- Nowy link: stary przestaje działać, a wszystkie urządzenia zostają wylogowane.
create function public.reset_link(c uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare t text := replace(gen_random_uuid()::text, '-', '');
begin
  if not app.coaches(c) then raise exception 'brak dostępu'; end if;
  update public.client_keys set token = t where client_id = c;
  delete from public.client_devices where client_id = c;
  return t;
end $$;

-- Jedyne, co podopieczny zmienia na swojej karcie: kolor i znacznik przeczytania.
create function public.client_prefs(new_color text default null, seen boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.clients set
    color = coalesce(new_color, color),
    seen_c = case when seen then now() else seen_c end
  where id = app.my_client();
end $$;

revoke all on function public.claim_link(text), public.reset_link(uuid), public.client_prefs(text, boolean) from public, anon;
grant execute on function public.claim_link(text), public.reset_link(uuid), public.client_prefs(text, boolean) to authenticated;

/* ---------- uprawnienia ---------- */
revoke all on public.trainers, public.clients, public.client_keys, public.client_devices,
  public.days, public.weeks, public.measures, public.foods, public.notes from anon, authenticated;
grant select, insert on public.trainers to authenticated;
grant update (name) on public.trainers to authenticated;
grant select, delete on public.clients to authenticated;
grant insert (id, name, color, plan) on public.clients to authenticated;
grant update (name, color, plan, archived, seen_t) on public.clients to authenticated;
grant select on public.client_keys to authenticated;
grant select, insert, update, delete on public.days, public.weeks, public.measures, public.foods to authenticated;
grant select, insert, delete on public.notes to authenticated;

alter table public.trainers enable row level security;
alter table public.clients enable row level security;
alter table public.client_keys enable row level security;
alter table public.client_devices enable row level security;
alter table public.days enable row level security;
alter table public.weeks enable row level security;
alter table public.measures enable row level security;
alter table public.foods enable row level security;
alter table public.notes enable row level security;

create policy read_trainer on public.trainers for select to authenticated
  using (id = (select auth.uid()) or id = (select app.my_trainer()));
create policy join_trainer on public.trainers for insert to authenticated
  with check (id = (select auth.uid()) and coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false) = false);
create policy edit_trainer on public.trainers for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy read_client on public.clients for select to authenticated
  using (trainer_id = (select auth.uid()) or id = (select app.my_client()));
create policy add_client on public.clients for insert to authenticated
  with check (trainer_id = (select auth.uid()));
create policy edit_client on public.clients for update to authenticated
  using (trainer_id = (select auth.uid())) with check (trainer_id = (select auth.uid()));
create policy drop_client on public.clients for delete to authenticated
  using (trainer_id = (select auth.uid()));

create policy read_key on public.client_keys for select to authenticated
  using (client_id = (select app.my_client()) or app.coaches(client_id));

create policy read_days on public.days for select to authenticated
  using (client_id = (select app.my_client()) or app.coaches(client_id));
create policy write_days on public.days for all to authenticated
  using (client_id = (select app.my_client())) with check (client_id = (select app.my_client()));

create policy read_weeks on public.weeks for select to authenticated
  using (client_id = (select app.my_client()) or app.coaches(client_id));
create policy write_weeks on public.weeks for all to authenticated
  using (client_id = (select app.my_client())) with check (client_id = (select app.my_client()));

create policy read_measures on public.measures for select to authenticated
  using (client_id = (select app.my_client()) or app.coaches(client_id));
create policy write_measures on public.measures for all to authenticated
  using (client_id = (select app.my_client())) with check (client_id = (select app.my_client()));

create policy read_foods on public.foods for select to authenticated
  using (client_id = (select app.my_client()) or app.coaches(client_id));
create policy write_foods on public.foods for all to authenticated
  using (client_id = (select app.my_client())) with check (client_id = (select app.my_client()));

create policy read_notes on public.notes for select to authenticated
  using (client_id = (select app.my_client()) or app.coaches(client_id));
create policy add_note on public.notes for insert to authenticated
  with check ((by = 'c' and client_id = (select app.my_client())) or (by = 't' and app.coaches(client_id)));
create policy drop_note on public.notes for delete to authenticated
  using ((by = 'c' and client_id = (select app.my_client())) or (by = 't' and app.coaches(client_id)));

/* ---------- zmiany na żywo ---------- */
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table
      public.clients, public.days, public.weeks, public.measures, public.foods, public.notes;
  end if;
end $$;
