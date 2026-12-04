-- LUME · Etapa 8: Metas e projetos
-- Projetos agrupam tarefas (com subtarefas) e podem ter orçamento e período.
-- Metas são financeiras (valor a juntar, com aportes) ou pessoais (etapas e tarefas).
-- Prazos de metas e datas de projetos NÃO são copiados para calendar_events:
-- a Agenda é montada no app unindo as tabelas de origem.
-- Valores sempre em centavos inteiros (bigint).

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  color text not null check (color in ('violeta', 'rosa', 'azul', 'verde', 'amarelo', 'laranja')),
  budget_cents bigint check (budget_cents is null or budget_cents between 1 and 100000000000),
  starts_on date,
  ends_on date,
  notes text not null default '' check (char_length(notes) <= 4000),
  completed_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint projects_period check (starts_on is null or ends_on is null or ends_on >= starts_on)
);
create index projects_user_id on public.projects (user_id) where deleted_at is null;
create trigger projects_updated before update on public.projects for each row execute function public.set_updated_at();

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  kind text not null check (kind in ('financial', 'personal')),
  icon text not null check (icon in ('trip', 'purchase', 'emergency', 'course', 'move', 'project', 'health', 'other')),
  color text not null check (color in ('violeta', 'rosa', 'azul', 'verde', 'amarelo', 'laranja')),
  -- financeira: valor a juntar; pessoal: orçamento previsto (opcional)
  target_cents bigint check (target_cents is null or target_cents between 1 and 100000000000),
  budget_cents bigint check (budget_cents is null or budget_cents between 1 and 100000000000),
  target_on date,
  -- etapas: [{ id, title, done }] (sempre lidas e salvas juntas, como as subtarefas)
  steps jsonb not null default '[]' check (jsonb_typeof(steps) = 'array' and jsonb_array_length(steps) <= 50 and pg_column_size(steps) < 32768),
  notes text not null default '' check (char_length(notes) <= 4000),
  completed_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint goals_amounts check (
    (kind = 'financial' and target_cents is not null and budget_cents is null) or
    (kind = 'personal' and target_cents is null)
  )
);
create index goals_user_id on public.goals (user_id) where deleted_at is null;
create trigger goals_updated before update on public.goals for each row execute function public.set_updated_at();

-- Aportes (ou retiradas, com valor negativo) de uma meta financeira.
create table public.goal_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id uuid not null references public.goals (id) on delete cascade,
  amount_cents bigint not null check (amount_cents <> 0 and amount_cents between -100000000000 and 100000000000),
  contributed_on date not null,
  note text not null default '' check (char_length(note) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index goal_contributions_goal on public.goal_contributions (goal_id) where deleted_at is null;
create trigger goal_contributions_updated before update on public.goal_contributions for each row execute function public.set_updated_at();

-- Tarefas ligadas a um projeto e/ou a uma meta.
alter table public.tasks
  add column project_id uuid references public.projects (id) on delete set null,
  add column goal_id uuid references public.goals (id) on delete set null;
create index tasks_project on public.tasks (project_id) where project_id is not null;
create index tasks_goal on public.tasks (goal_id) where goal_id is not null;

-- Referências sempre da mesma pessoa (a RLS não olha dentro das chaves estrangeiras).
create or replace function public.check_task_list() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.list_id is not null and not exists (
    select 1 from public.task_lists l where l.id = new.list_id and l.user_id = new.user_id
  ) then
    raise exception 'lista inválida' using errcode = '42501';
  end if;
  if new.project_id is not null and not exists (
    select 1 from public.projects p where p.id = new.project_id and p.user_id = new.user_id
  ) then
    raise exception 'projeto inválido' using errcode = '42501';
  end if;
  if new.goal_id is not null and not exists (
    select 1 from public.goals g where g.id = new.goal_id and g.user_id = new.user_id
  ) then
    raise exception 'meta inválida' using errcode = '42501';
  end if;
  return new;
end $$;

create function public.check_goal_refs() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.project_id is not null and not exists (
    select 1 from public.projects p where p.id = new.project_id and p.user_id = new.user_id
  ) then
    raise exception 'projeto inválido' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger goals_refs before insert or update on public.goals
  for each row execute function public.check_goal_refs();

create function public.check_contribution_goal() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (
    select 1 from public.goals g where g.id = new.goal_id and g.user_id = new.user_id and g.kind = 'financial'
  ) then
    raise exception 'meta inválida' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger goal_contributions_refs before insert or update on public.goal_contributions
  for each row execute function public.check_contribution_goal();

-- Segurança (RLS): cada pessoa só vê e altera o que é seu.
alter table public.projects enable row level security;
create policy "dados próprios" on public.projects for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.projects from anon;
grant select, insert, update, delete on public.projects to authenticated;

alter table public.goals enable row level security;
create policy "dados próprios" on public.goals for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.goals from anon;
grant select, insert, update, delete on public.goals to authenticated;

alter table public.goal_contributions enable row level security;
create policy "dados próprios" on public.goal_contributions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.goal_contributions from anon;
grant select, insert, update, delete on public.goal_contributions to authenticated;
