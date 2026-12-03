-- LUME · Etapa 5 (2ª parte): pagamento de fatura, transferências e histórico mensal
--
-- Transferência (type = transfer): sai de `account_id` e entra em `to_account_id`.
-- Pagamento de fatura (type = payment): sai de `account_id` e quita a fatura
-- `statement_month` (mês de fechamento, AAAA-MM) do cartão `to_card_id`.
-- Nenhum dos dois é receita nem despesa: as compras do cartão já foram contadas.

alter table public.transactions
  add column to_account_id uuid references public.accounts (id) on delete set null,
  add column to_card_id uuid references public.cards (id) on delete set null,
  add column statement_month char(7) check (statement_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  add constraint transactions_kind_check check (
    case type
      when 'transfer' then card_id is null and to_card_id is null and statement_month is null
        and installment_group_id is null and (to_account_id is null or to_account_id is distinct from account_id)
      when 'payment' then card_id is null and to_account_id is null and statement_month is not null
        and installment_group_id is null
      else to_account_id is null and to_card_id is null and statement_month is null
    end
  );
create index transactions_to_card on public.transactions (to_card_id, statement_month) where to_card_id is not null;

create or replace function public.check_transaction_refs() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.account_id is not null and not exists (
        select 1 from public.accounts a where a.id = new.account_id and a.user_id = new.user_id))
     or (new.to_account_id is not null and not exists (
        select 1 from public.accounts a where a.id = new.to_account_id and a.user_id = new.user_id)) then
    raise exception 'conta inválida' using errcode = '42501';
  end if;
  if (new.card_id is not null and not exists (
        select 1 from public.cards c where c.id = new.card_id and c.user_id = new.user_id))
     or (new.to_card_id is not null and not exists (
        select 1 from public.cards c where c.id = new.to_card_id and c.user_id = new.user_id)) then
    raise exception 'cartão inválido' using errcode = '42501';
  end if;
  if new.category_id is not null and not exists (
    select 1 from public.categories c where c.id = new.category_id and (c.user_id is null or c.user_id = new.user_id)
  ) then
    raise exception 'categoria inválida' using errcode = '42501';
  end if;
  return new;
end $$;

-- ─── Histórico: retrato de cada mês fechado ───────────────────────────────
-- Calculado no app a partir dos lançamentos; guardado para consulta futura
-- (assistente, comparativos longos). Um por pessoa e mês.
create table public.monthly_reports (
  user_id uuid not null references auth.users (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  snapshot jsonb not null check (pg_column_size(snapshot) < 65536),
  version smallint not null default 1,
  generated_at timestamptz not null default now(),
  primary key (user_id, month)
);

alter table public.monthly_reports enable row level security;
create policy "fechamentos próprios" on public.monthly_reports for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.monthly_reports from anon;
grant select, insert, update, delete on public.monthly_reports to authenticated;
