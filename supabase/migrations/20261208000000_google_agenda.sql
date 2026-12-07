-- LUME · Google Agenda (mão dupla)
-- A Edge Function `google-calendar` guarda a autorização do Google e sincroniza
-- `calendar_events` com a agenda principal da pessoa: o que muda no Google entra no
-- LUME e o que muda no LUME vai para o Google. O app não lê nem grava esta tabela.

create table public.google_calendar_links (
  user_id uuid primary key references auth.users (id) on delete cascade,
  google_email text check (char_length(google_email) <= 320),
  calendar_id text not null default 'primary' check (char_length(calendar_id) <= 255),
  -- token de renovação do Google (só o servidor lê; nunca vai para o app)
  refresh_token text,
  time_zone text not null default 'America/Sao_Paulo' check (char_length(time_zone) <= 64),
  -- autorização em andamento: valor aleatório que volta do Google (anti-CSRF)
  pending_state text check (char_length(pending_state) <= 128),
  pending_until timestamptz,
  status text not null default 'pending' check (status in ('pending', 'active', 'needs_action')),
  connected_at timestamptz,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index google_calendar_links_state on public.google_calendar_links (pending_state) where pending_state is not null;
create trigger google_calendar_links_updated before update on public.google_calendar_links for each row execute function public.set_updated_at();

alter table public.google_calendar_links enable row level security;
-- nenhuma política: só o servidor (service_role) acessa
revoke all on public.google_calendar_links from anon, authenticated;

-- Compromissos criados no LUME também ganham o id do Google depois de enviados:
-- "source" diz onde nasceram; "external_event_id" liga os dois lados.
alter table public.calendar_events drop constraint calendar_events_external;
alter table public.calendar_events add constraint calendar_events_external check (source = 'lume' or external_event_id is not null);
drop index public.calendar_events_external_once;
create unique index calendar_events_external_once on public.calendar_events (user_id, external_event_id) where external_event_id is not null;
-- controle da sincronização:
--   external_updated_at = "updated" do Google na última vez que os lados ficaram iguais
--   external_synced_at  = updated_at do LUME nesse momento (mudou depois = mudança no LUME)
alter table public.calendar_events add column external_updated_at timestamptz;
alter table public.calendar_events add column external_synced_at timestamptz;

-- "Marcar como sincronizado" usa o relógio do banco: quando o servidor grava
-- external_synced_at, ele vira now(), o mesmo instante que o updated_at recebe.
create function public.calendar_events_sync_mark() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.external_synced_at is not null and (tg_op = 'INSERT' or new.external_synced_at is distinct from old.external_synced_at) then
    new.external_synced_at := now();
  end if;
  return new;
end $$;
create trigger calendar_events_sync_mark before insert or update on public.calendar_events
  for each row execute function public.calendar_events_sync_mark();
