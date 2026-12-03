-- LUME · Etapa 4 (2ª parte): contas e cartões de crédito
-- Contas (corrente, poupança, carteira, dinheiro) já existem em `accounts`.
-- Aqui entram os cartões (limite, fechamento, vencimento) e o vínculo do
-- lançamento com a conta OU o cartão usado para pagar.

create table public.cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- conta que paga a fatura (opcional)
  account_id uuid references public.accounts (id) on delete set null,
  name text not null check (char_length(name) between 1 and 60),
  limit_cents bigint check (limit_cents is null or limit_cents >= 0),
  closing_day smallint not null check (closing_day between 1 and 31),
  due_day smallint not null check (due_day between 1 and 31),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index cards_user_id on public.cards (user_id);

create trigger cards_updated before update on public.cards for each row execute function public.set_updated_at();

-- A conta que paga a fatura precisa ser da mesma pessoa.
create function public.check_card_account() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.account_id is not null and not exists (
    select 1 from public.accounts a where a.id = new.account_id and a.user_id = new.user_id
  ) then
    raise exception 'conta inválida' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger cards_refs before insert or update on public.cards
  for each row execute function public.check_card_account();

-- Lançamento: pago com uma conta OU um cartão (ou nenhum, se não informado).
alter table public.transactions
  add column card_id uuid references public.cards (id) on delete set null,
  add constraint transactions_account_or_card check (account_id is null or card_id is null);
create index transactions_card on public.transactions (card_id) where card_id is not null;

create or replace function public.check_transaction_refs() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.account_id is not null and not exists (
    select 1 from public.accounts a where a.id = new.account_id and a.user_id = new.user_id
  ) then
    raise exception 'conta inválida' using errcode = '42501';
  end if;
  if new.card_id is not null and not exists (
    select 1 from public.cards c where c.id = new.card_id and c.user_id = new.user_id
  ) then
    raise exception 'cartão inválido' using errcode = '42501';
  end if;
  if new.category_id is not null and not exists (
    select 1 from public.categories c where c.id = new.category_id and (c.user_id is null or c.user_id = new.user_id)
  ) then
    raise exception 'categoria inválida' using errcode = '42501';
  end if;
  return new;
end $$;

-- Segurança (RLS)
alter table public.cards enable row level security;
create policy "cartões próprios" on public.cards for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.cards from anon;
grant select, insert, update, delete on public.cards to authenticated;
