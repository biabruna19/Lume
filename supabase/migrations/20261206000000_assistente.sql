-- LUME · Etapa 10: Assistente
-- As conversas ficam no aparelho (não vão para o banco). Aqui só o limite diário de
-- perguntas à IA por pessoa, que protege a conta de uso abusivo. Quem soma é a Edge
-- Function `assistant` (service_role), pela função abaixo; o app só pode ler o próprio uso.

create table public.assistant_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  requests integer not null default 0 check (requests >= 0),
  primary key (user_id, day)
);

alter table public.assistant_usage enable row level security;
create policy "dados próprios" on public.assistant_usage for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.assistant_usage from anon, authenticated;
grant select on public.assistant_usage to authenticated;

-- Conta mais uma chamada do dia e diz se ainda está dentro do limite (atômico).
create function public.assistant_take_quota(p_user uuid, p_limit integer)
returns boolean
language sql
security definer
set search_path = ''
as $$
  insert into public.assistant_usage as u (user_id, day, requests)
  values (p_user, (now() at time zone 'America/Sao_Paulo')::date, 1)
  on conflict (user_id, day) do update set requests = u.requests + 1
  returning requests <= p_limit;
$$;
revoke all on function public.assistant_take_quota(uuid, integer) from public, anon, authenticated;
grant execute on function public.assistant_take_quota(uuid, integer) to service_role;
