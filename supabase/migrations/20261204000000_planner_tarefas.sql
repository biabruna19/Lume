-- LUME · Etapa 6 (1ª parte): Planner — tarefas e listas personalizadas
-- O id nasce no aparelho (UUID) e é o mesmo aqui: reenviar não duplica.
-- Subtarefas ficam dentro da tarefa (jsonb): são sempre lidas e salvas juntas.

create table public.task_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  color text not null check (color in ('violeta', 'rosa', 'azul', 'verde', 'amarelo', 'laranja')),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index task_lists_user_id on public.task_lists (user_id);
create trigger task_lists_updated before update on public.task_lists for each row execute function public.set_updated_at();

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  list_id uuid references public.task_lists (id) on delete set null,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  notes text not null default '' check (char_length(notes) <= 4000),
  priority smallint not null default 0 check (priority between 0 and 3),
  due_on date,
  due_time time,
  -- pedaço do padrão RRULE (ver apps/web/src/features/planner/recurrence.ts)
  recurrence_rule text check (recurrence_rule is null or (char_length(recurrence_rule) <= 200 and recurrence_rule ~ '^FREQ=(DAILY|WEEKLY|MONTHLY|YEARLY)(;[A-Z]+=[A-Z0-9,]+)*$')),
  subtasks jsonb not null default '[]' check (jsonb_typeof(subtasks) = 'array' and jsonb_array_length(subtasks) <= 50 and pg_column_size(subtasks) < 32768),
  completed_at timestamptz,
  -- ocorrência criada ao concluir uma tarefa recorrente
  next_task_id uuid,
  position bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint tasks_time_needs_date check (due_time is null or due_on is not null),
  constraint tasks_repeat_needs_date check (recurrence_rule is null or due_on is not null)
);
create index tasks_user_due on public.tasks (user_id, due_on) where deleted_at is null;
create trigger tasks_updated before update on public.tasks for each row execute function public.set_updated_at();

-- A lista precisa ser da mesma pessoa.
create function public.check_task_list() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.list_id is not null and not exists (
    select 1 from public.task_lists l where l.id = new.list_id and l.user_id = new.user_id
  ) then
    raise exception 'lista inválida' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger tasks_refs before insert or update on public.tasks
  for each row execute function public.check_task_list();

-- Segurança (RLS): cada pessoa só vê e altera o que é seu.
alter table public.task_lists enable row level security;
create policy "listas próprias" on public.task_lists for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.task_lists from anon;
grant select, insert, update, delete on public.task_lists to authenticated;

alter table public.tasks enable row level security;
create policy "tarefas próprias" on public.tasks for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.tasks from anon;
grant select, insert, update, delete on public.tasks to authenticated;
