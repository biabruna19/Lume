-- LUME · Versão 2
-- 1. Novos temas de destaque: Cereja, Turquesa e Grafite & Dourado.
-- 2. Orçamento por categoria: um limite mensal de gastos por categoria.
-- 3. Contas fixas e assinaturas: lançamentos que se repetem todo mês. O app
--    cria o lançamento do mês quando chega o dia; o id do lançamento é
--    derivado da conta fixa e do mês, então dois aparelhos não o duplicam.
-- Valores sempre em centavos inteiros (bigint).

alter type public.accent_theme add value if not exists 'cereja';
alter type public.accent_theme add value if not exists 'turquesa';
alter type public.accent_theme add value if not exists 'grafiteDourado';

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category text not null check (char_length(btrim(category)) between 1 and 40),
  limit_cents bigint not null check (limit_cents between 1 and 100000000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
-- Sem índice único por categoria: dois aparelhos sem conexão podem criar o
-- mesmo limite; o app usa o mais recente e não trava a sincronização.
create index budgets_user_id on public.budgets (user_id) where deleted_at is null;
create trigger budgets_updated before update on public.budgets for each row execute function public.set_updated_at();

create table public.recurring_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  description text not null check (char_length(btrim(description)) between 1 and 80),
  amount_cents bigint not null check (amount_cents between 1 and 100000000000),
  type text not null check (type in ('expense', 'income')),
  category text not null check (char_length(btrim(category)) between 1 and 40),
  -- conta ou cartão (id do app; pode já ter sido excluído)
  method_id text check (method_id is null or char_length(method_id) between 1 and 64),
  day smallint not null check (day between 1 and 31),
  starts_on date not null,
  ends_on date,
  -- último mês (AAAA-MM) cujo lançamento já foi criado
  generated_through text check (generated_through is null or generated_through ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint recurring_period check (ends_on is null or ends_on >= starts_on)
);
create index recurring_transactions_user_id on public.recurring_transactions (user_id) where deleted_at is null;
create trigger recurring_transactions_updated before update on public.recurring_transactions for each row execute function public.set_updated_at();

-- Segurança (RLS): cada pessoa só vê e altera o que é seu.
alter table public.budgets enable row level security;
create policy "dados próprios" on public.budgets for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.budgets from anon;
grant select, insert, update, delete on public.budgets to authenticated;

alter table public.recurring_transactions enable row level security;
create policy "dados próprios" on public.recurring_transactions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.recurring_transactions from anon;
grant select, insert, update, delete on public.recurring_transactions to authenticated;
