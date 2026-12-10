-- LUME · Lista de compras (checklist): mercado e qualquer outra compra, com quando
-- comprar (um dia, "quando eu receber" ou sem data) e valor estimado em centavos.
create table public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  category text not null default 'Mercado' check (char_length(btrim(category)) between 1 and 30),
  price_cents bigint check (price_cents is null or price_cents between 1 and 100000000000),
  -- none = sem data · date = no dia planned_on · payday = quando cair a entrada fixa
  plan text not null default 'none' check (plan in ('none', 'date', 'payday')),
  planned_on date,
  bought_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (plan <> 'date' or planned_on is not null)
);
create index shopping_items_user on public.shopping_items (user_id) where deleted_at is null;
create trigger shopping_items_updated before update on public.shopping_items for each row execute function public.set_updated_at();

alter table public.shopping_items enable row level security;
create policy "dados próprios" on public.shopping_items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.shopping_items from anon;
grant select, insert, update, delete on public.shopping_items to authenticated;
