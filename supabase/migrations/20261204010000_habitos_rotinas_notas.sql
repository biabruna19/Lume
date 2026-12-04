-- LUME · Etapa 6 (2ª parte): hábitos, rotinas e notas
-- Como nas tarefas, o id nasce no aparelho (UUID). Registros diários (hábito e
-- rotina) têm chave (item, dia): reenviar atualiza, nunca duplica.

-- ── Hábitos ──
create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  icon text not null check (icon in ('water', 'book', 'study', 'workout', 'sleep', 'meditate', 'walk', 'food', 'pill', 'heart')),
  color text not null check (color in ('violeta', 'rosa', 'azul', 'verde', 'amarelo', 'laranja')),
  -- "daily" · "days:1,3,5" (0 = domingo) · "weekly:3" (vezes por semana)
  schedule text not null check (schedule ~ '^(daily|days:[0-6](,[0-6]){0,6}|weekly:[1-7])$'),
  target smallint not null default 1 check (target between 1 and 100),
  unit text not null default '' check (char_length(unit) <= 20),
  position integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index habits_user_id on public.habits (user_id);
create trigger habits_updated before update on public.habits for each row execute function public.set_updated_at();

create table public.habit_logs (
  habit_id uuid not null references public.habits (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  log_date date not null,
  value smallint not null check (value between 0 and 1000),
  updated_at timestamptz not null default now(),
  primary key (habit_id, log_date)
);
create index habit_logs_user on public.habit_logs (user_id, log_date);
create trigger habit_logs_updated before update on public.habit_logs for each row execute function public.set_updated_at();

-- ── Rotinas ──
create table public.routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  start_time time,
  days smallint[] not null check (cardinality(days) between 1 and 7 and days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  steps jsonb not null check (jsonb_typeof(steps) = 'array' and jsonb_array_length(steps) between 1 and 30 and pg_column_size(steps) < 16384),
  color text not null check (color in ('violeta', 'rosa', 'azul', 'verde', 'amarelo', 'laranja')),
  position integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index routines_user_id on public.routines (user_id);
create trigger routines_updated before update on public.routines for each row execute function public.set_updated_at();

create table public.routine_logs (
  routine_id uuid not null references public.routines (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  log_date date not null,
  -- ids dos passos feitos no dia
  done jsonb not null default '[]' check (jsonb_typeof(done) = 'array' and jsonb_array_length(done) <= 30),
  updated_at timestamptz not null default now(),
  primary key (routine_id, log_date)
);
create index routine_logs_user on public.routine_logs (user_id, log_date);
create trigger routine_logs_updated before update on public.routine_logs for each row execute function public.set_updated_at();

-- ── Notas ──
create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default '' check (char_length(title) <= 120),
  body text not null default '' check (char_length(body) <= 10000),
  pinned boolean not null default false,
  color text check (color is null or color in ('violeta', 'rosa', 'azul', 'verde', 'amarelo', 'laranja')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint notes_not_empty check (btrim(title) <> '' or btrim(body) <> '')
);
create index notes_user_id on public.notes (user_id);
create trigger notes_updated before update on public.notes for each row execute function public.set_updated_at();

-- O registro do dia precisa ser de um hábito/rotina da mesma pessoa.
create function public.check_habit_log_owner() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.habits h where h.id = new.habit_id and h.user_id = new.user_id) then
    raise exception 'hábito inválido' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger habit_logs_owner before insert or update on public.habit_logs for each row execute function public.check_habit_log_owner();

create function public.check_routine_log_owner() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.routines r where r.id = new.routine_id and r.user_id = new.user_id) then
    raise exception 'rotina inválida' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger routine_logs_owner before insert or update on public.routine_logs for each row execute function public.check_routine_log_owner();

-- Segurança (RLS): cada pessoa só vê e altera o que é seu.
do $$
declare t text;
begin
  foreach t in array array['habits', 'habit_logs', 'routines', 'routine_logs', 'notes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "dados próprios" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
