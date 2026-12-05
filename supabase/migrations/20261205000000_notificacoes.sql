-- LUME · Etapa 9: Notificações
-- O app calcula os avisos a partir dos dados (contas, compromissos, tarefas, hábitos,
-- metas, limites, resumos) e guarda os dos próximos dias em `notifications`.
-- A Edge Function `send-notifications` (rodada pelo agendador) envia por Web Push
-- o que chegou na hora e marca `sent_at`. O app não consegue marcar nem desmarcar
-- `sent_at` (sem permissão na coluna): só o servidor.

-- Aparelhos que aceitaram receber avisos (um por navegador/app instalado).
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) between 1 and 200),
  auth text not null check (char_length(auth) between 1 and 100),
  user_agent text not null default '' check (char_length(user_agent) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (user_id, endpoint)
);
create trigger push_subscriptions_updated before update on public.push_subscriptions for each row execute function public.set_updated_at();

-- Avisos agendados. `key` identifica o aviso (ex.: conta X, 1 dia antes): reenviar a
-- agenda não duplica, e um aviso já enviado não sai de novo.
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  key text not null check (char_length(key) between 1 and 300),
  kind text not null check (kind in ('bill', 'event', 'task', 'habit', 'goal', 'spending', 'weekly', 'monthly')),
  title text not null check (char_length(title) between 1 and 120),
  body text not null default '' check (char_length(body) <= 300),
  url text not null default '/' check (url ~ '^/' and char_length(url) <= 200),
  scheduled_for timestamptz not null,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, key)
);
create index notifications_due on public.notifications (scheduled_for) where sent_at is null;
create trigger notifications_updated before update on public.notifications for each row execute function public.set_updated_at();

-- Preferências (antecedência e frequência), uma linha por pessoa.
create table public.notification_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  settings jsonb not null check (jsonb_typeof(settings) = 'object' and pg_column_size(settings) < 8192),
  updated_at timestamptz not null default now()
);

-- Segurança (RLS): cada pessoa só vê e altera o que é seu.
alter table public.push_subscriptions enable row level security;
create policy "dados próprios" on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.push_subscriptions from anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;

alter table public.notifications enable row level security;
create policy "dados próprios" on public.notifications for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.notifications from anon, authenticated;
grant select, delete on public.notifications to authenticated;
-- sem sent_at: só o servidor (service_role) marca o que foi enviado
grant insert (user_id, key, kind, title, body, url, scheduled_for) on public.notifications to authenticated;
grant update (user_id, key, kind, title, body, url, scheduled_for) on public.notifications to authenticated;

alter table public.notification_settings enable row level security;
create policy "dados próprios" on public.notification_settings for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.notification_settings from anon, authenticated;
grant select, insert, update, delete on public.notification_settings to authenticated;
