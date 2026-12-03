-- LUME · Etapa 2 · Fundação do banco
-- Conta (perfil e preferências), categorias, contas financeiras e lançamentos.
-- Regras: toda tabela pessoal tem user_id + RLS; dinheiro em centavos (bigint), nunca float.

-- ─── Tipos ────────────────────────────────────────────────────────────────
create type public.accent_theme as enum ('roxo', 'rosa', 'azul', 'verde', 'amarelo', 'laranja', 'pretoBranco');
create type public.color_mode as enum ('dark', 'light', 'system');
create type public.category_kind as enum ('expense', 'income');
create type public.account_kind as enum ('checking', 'savings', 'wallet', 'cash', 'investment');
create type public.transaction_type as enum ('expense', 'income', 'transfer', 'payment', 'refund');
create type public.transaction_source as enum ('manual', 'quick_entry', 'assistant', 'import');

-- ─── updated_at automático ────────────────────────────────────────────────
create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ─── Perfil ───────────────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 40),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ─── Preferências ─────────────────────────────────────────────────────────
create table public.user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  accent public.accent_theme not null default 'roxo',
  color_mode public.color_mode not null default 'dark',
  hide_balance boolean not null default false,
  onboarding_completed boolean not null default false,
  timezone text not null default 'America/Sao_Paulo',
  currency char(3) not null default 'BRL',
  week_starts_on smallint not null default 0 check (week_starts_on between 0 and 6),
  insights_enabled boolean not null default true,
  notification_settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ─── Categorias (user_id nulo = padrão do sistema, só leitura) ───────────
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  icon text not null default 'sparkles',
  color text not null default 'chart-5',
  kind public.category_kind not null,
  parent_id uuid references public.categories (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index categories_system_name on public.categories (name) where user_id is null;
create unique index categories_user_name on public.categories (user_id, name) where user_id is not null and deleted_at is null;
create index categories_user_id on public.categories (user_id);

insert into public.categories (name, icon, color, kind) values
  ('Moradia', 'house', 'chart-1', 'expense'),
  ('Alimentação', 'utensils', 'chart-2', 'expense'),
  ('Transporte', 'bus', 'chart-3', 'expense'),
  ('Lazer', 'clapperboard', 'chart-4', 'expense'),
  ('Saúde', 'heart-pulse', 'chart-6', 'expense'),
  ('Educação', 'book-open', 'chart-7', 'expense'),
  ('Compras', 'shopping-bag', 'chart-8', 'expense'),
  ('Outros', 'sparkles', 'chart-5', 'expense'),
  ('Salário', 'wallet', 'chart-income', 'income'),
  ('Receitas', 'circle-dollar-sign', 'chart-income', 'income');

-- ─── Contas financeiras ───────────────────────────────────────────────────
create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  kind public.account_kind not null default 'wallet',
  opening_balance_cents bigint not null default 0,
  currency char(3) not null default 'BRL',
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index accounts_user_id on public.accounts (user_id);

-- ─── Lançamentos ──────────────────────────────────────────────────────────
-- Cartões, faturas, parcelas e importação bancária entram nas etapas 4, 5 e 11
-- (novas colunas e a regra "conta OU cartão").
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  client_id uuid not null,
  type public.transaction_type not null,
  amount_cents bigint not null check (amount_cents > 0),
  currency char(3) not null default 'BRL',
  description text not null check (char_length(description) between 1 and 120),
  category_id uuid references public.categories (id) on delete set null,
  account_id uuid references public.accounts (id) on delete set null,
  purchase_on date not null,
  occurred_at timestamptz not null default now(),
  source public.transaction_source not null default 'manual',
  raw_input text check (char_length(raw_input) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, client_id)
);
create index transactions_user_purchase on public.transactions (user_id, purchase_on desc);

-- Não deixa ligar um lançamento a conta/categoria de outra pessoa.
create function public.check_transaction_refs() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.account_id is not null and not exists (
    select 1 from public.accounts a where a.id = new.account_id and a.user_id = new.user_id
  ) then
    raise exception 'conta inválida' using errcode = '42501';
  end if;
  if new.category_id is not null and not exists (
    select 1 from public.categories c where c.id = new.category_id and (c.user_id is null or c.user_id = new.user_id)
  ) then
    raise exception 'categoria inválida' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger transactions_refs before insert or update on public.transactions
  for each row execute function public.check_transaction_refs();

-- updated_at
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
create trigger user_preferences_updated before update on public.user_preferences for each row execute function public.set_updated_at();
create trigger categories_updated before update on public.categories for each row execute function public.set_updated_at();
create trigger accounts_updated before update on public.accounts for each row execute function public.set_updated_at();
create trigger transactions_updated before update on public.transactions for each row execute function public.set_updated_at();

-- ─── Novo usuário: perfil, preferências e carteira ────────────────────────
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
    values (new.id, left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 40));
  insert into public.user_preferences (user_id) values (new.id);
  insert into public.accounts (user_id, name, kind) values (new.id, 'Carteira', 'wallet');
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─── Segurança (RLS): cada pessoa só vê e altera o que é dela ─────────────
alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.categories enable row level security;
alter table public.accounts enable row level security;
alter table public.transactions enable row level security;

create policy "perfil próprio" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "perfil próprio: editar" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "preferências próprias" on public.user_preferences for select to authenticated using (user_id = (select auth.uid()));
create policy "preferências próprias: editar" on public.user_preferences for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "categorias: ler padrão e próprias" on public.categories for select to authenticated
  using (user_id is null or user_id = (select auth.uid()));
create policy "categorias próprias: criar" on public.categories for insert to authenticated with check (user_id = (select auth.uid()));
create policy "categorias próprias: editar" on public.categories for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "categorias próprias: excluir" on public.categories for delete to authenticated using (user_id = (select auth.uid()));

create policy "contas próprias" on public.accounts for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "lançamentos próprios" on public.transactions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Visitantes sem login (anon) não acessam nada.
revoke all on public.profiles, public.user_preferences, public.categories, public.accounts, public.transactions from anon;
grant select, update on public.profiles, public.user_preferences to authenticated;
grant select, insert, update, delete on public.categories, public.accounts, public.transactions to authenticated;
