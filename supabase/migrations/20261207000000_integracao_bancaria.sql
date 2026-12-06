-- LUME · Etapa 11: Integração bancária (Open Finance, somente leitura)
-- A pessoa conecta o banco pelo widget do provedor (Pluggy Connect): a senha do banco
-- vai direto para o provedor e nunca passa pelo LUME. A Edge Function `bank`
-- (service_role) registra a conexão, busca contas, saldos e movimentações e grava
-- aqui. O app só lê; a única coluna que ele altera é `linked_method_id` (qual conta
-- ou cartão do LUME corresponde a cada conta do banco).
-- Movimentação importada vira lançamento só depois da revisão na tela (importar,
-- conciliar com um lançamento manual ou ignorar), e `transactions.import_key`
-- impede que a mesma movimentação vire dois lançamentos.

create table public.bank_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (provider in ('pluggy')),
  provider_item_id text not null check (char_length(provider_item_id) between 1 and 100),
  institution text not null default '' check (char_length(institution) <= 120),
  institution_logo text check (institution_logo ~ '^https://' and char_length(institution_logo) <= 500),
  status text not null check (status in ('active', 'updating', 'needs_action', 'error')),
  provider_status text not null default '' check (char_length(provider_status) <= 60),
  consent_at timestamptz not null default now(),
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_item_id)
);
create index bank_connections_user on public.bank_connections (user_id);
create trigger bank_connections_updated before update on public.bank_connections for each row execute function public.set_updated_at();

create table public.bank_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  connection_id uuid not null references public.bank_connections (id) on delete cascade,
  provider_account_id text not null check (char_length(provider_account_id) between 1 and 100),
  kind text not null check (kind in ('checking', 'savings', 'credit_card')),
  name text not null check (char_length(name) between 1 and 120),
  number_hint text not null default '' check (char_length(number_hint) <= 12),
  currency char(3) not null default 'BRL',
  balance_cents bigint not null,
  credit_limit_cents bigint check (credit_limit_cents >= 0),
  available_limit_cents bigint,
  close_on date,
  due_on date,
  -- conta ou cartão do LUME que corresponde a esta conta do banco (escolhido pela pessoa)
  linked_method_id uuid,
  updated_at timestamptz not null default now(),
  unique (connection_id, provider_account_id)
);
create index bank_accounts_user on public.bank_accounts (user_id);
create trigger bank_accounts_updated before update on public.bank_accounts for each row execute function public.set_updated_at();

create table public.bank_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  account_id uuid not null references public.bank_accounts (id) on delete cascade,
  provider_transaction_id text not null check (char_length(provider_transaction_id) between 1 and 100),
  direction text not null check (direction in ('debit', 'credit')),
  amount_cents bigint not null check (amount_cents > 0),
  currency char(3) not null default 'BRL',
  description text not null check (char_length(description) between 1 and 200),
  provider_category text check (char_length(provider_category) <= 80),
  -- data da compra (no cartão, a data original da compra)
  purchase_on date not null,
  -- data de processamento bancário (quando entrou no extrato/fatura)
  posted_on date not null,
  status text not null check (status in ('posted', 'pending')),
  installment_number integer check (installment_number > 0),
  installment_count integer check (installment_count > 0),
  fetched_at timestamptz not null default now(),
  unique (account_id, provider_transaction_id)
);
create index bank_transactions_user_day on public.bank_transactions (user_id, purchase_on desc);

-- Segurança (RLS): cada pessoa só vê o que é seu; só o servidor grava.
alter table public.bank_connections enable row level security;
create policy "dados próprios" on public.bank_connections for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.bank_connections from anon, authenticated;
grant select on public.bank_connections to authenticated;

alter table public.bank_accounts enable row level security;
create policy "dados próprios (ler)" on public.bank_accounts for select to authenticated
  using (user_id = (select auth.uid()));
create policy "dados próprios (vincular)" on public.bank_accounts for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.bank_accounts from anon, authenticated;
grant select on public.bank_accounts to authenticated;
grant update (linked_method_id) on public.bank_accounts to authenticated;

alter table public.bank_transactions enable row level security;
create policy "dados próprios" on public.bank_transactions for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.bank_transactions from anon, authenticated;
grant select on public.bank_transactions to authenticated;

-- Lançamento criado ou conciliado a partir de uma importação (Open Finance ou arquivo
-- OFX): a chave da movimentação de origem. Uma movimentação vira no máximo um lançamento.
alter table public.transactions
  add column import_key text check (char_length(import_key) between 1 and 200);
create unique index transactions_import_key on public.transactions (user_id, import_key)
  where import_key is not null and deleted_at is null;
