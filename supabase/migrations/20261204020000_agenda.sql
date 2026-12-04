-- LUME · Etapa 7: Agenda
-- Só os compromissos cadastrados na Agenda ficam aqui. Tarefas com horário,
-- faturas de cartão (e, na Etapa 8, metas com prazo e eventos de projetos)
-- NÃO são copiadas: o app monta a agenda unindo as tabelas de origem.
-- Datas e horários locais (como em tasks): um compromisso às 15h continua às 15h.

create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  kind text not null check (kind in ('appointment', 'meeting', 'trip', 'medical', 'important_date', 'reminder', 'bill', 'other')),
  starts_on date not null,
  start_time time, -- null = dia inteiro
  ends_on date not null,
  end_time time,
  location text not null default '' check (char_length(location) <= 120),
  notes text not null default '' check (char_length(notes) <= 2000),
  recurrence_rule text check (recurrence_rule is null or (char_length(recurrence_rule) <= 200 and recurrence_rule ~ '^FREQ=(DAILY|WEEKLY|MONTHLY|YEARLY)(;[A-Z]+=[A-Z0-9,]+)*$')),
  -- vencimentos: valor previsto (centavos) e ocorrências já pagas
  amount_cents bigint check (amount_cents is null or (kind = 'bill' and amount_cents between 0 and 100000000000)),
  done_dates date[] not null default '{}' check (cardinality(done_dates) <= 500),
  -- integração futura (Google Calendar): de onde veio e o id lá fora
  source text not null default 'lume' check (source in ('lume', 'google')),
  external_calendar_id text check (char_length(external_calendar_id) <= 255),
  external_event_id text check (char_length(external_event_id) <= 1024),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint calendar_events_period check (ends_on >= starts_on),
  constraint calendar_events_end_time check (end_time is null or (start_time is not null and (ends_on > starts_on or end_time >= start_time))),
  constraint calendar_events_done_only_bills check (kind = 'bill' or cardinality(done_dates) = 0),
  constraint calendar_events_external check ((source = 'lume') = (external_event_id is null))
);
create index calendar_events_user_period on public.calendar_events (user_id, starts_on, ends_on);
-- um evento externo entra uma vez só por pessoa
create unique index calendar_events_external_once on public.calendar_events (user_id, source, external_event_id) where external_event_id is not null;
create trigger calendar_events_updated before update on public.calendar_events for each row execute function public.set_updated_at();

alter table public.calendar_events enable row level security;
create policy "dados próprios" on public.calendar_events for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.calendar_events from anon;
grant select, insert, update, delete on public.calendar_events to authenticated;
