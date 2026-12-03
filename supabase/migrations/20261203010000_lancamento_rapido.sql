-- LUME · Etapa 4 · Lançamento rápido: categorias da especificação, parcelas,
-- edição pelo aparelho e aprendizado com as correções.

-- Categorias padrão que faltavam (especificação 6.2)
insert into public.categories (name, icon, color, kind) values
  ('Assinaturas', 'repeat', 'chart-9', 'expense'),
  ('Viagens', 'plane', 'chart-10', 'expense'),
  ('Contas', 'receipt-text', 'chart-11', 'expense')
on conflict do nothing;

-- Parcelas: cada parcela é um lançamento no seu mês, ligadas pelo grupo.
alter table public.transactions
  add column installment_group_id uuid,
  add column installment_number smallint,
  add column installment_count smallint,
  add constraint transactions_installment_check check (
    (installment_group_id is null and installment_number is null and installment_count is null)
    or (installment_group_id is not null and installment_count between 2 and 72 and installment_number between 1 and installment_count)
  );
create index transactions_installment_group on public.transactions (user_id, installment_group_id) where installment_group_id is not null;

-- Regras aprendidas: estabelecimento (normalizado) → categoria escolhida pela pessoa.
create table public.category_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  pattern text not null check (char_length(pattern) between 1 and 120),
  category_id uuid not null references public.categories (id) on delete cascade,
  hits integer not null default 1 check (hits >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, pattern)
);

create function public.check_rule_category() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (
    select 1 from public.categories c where c.id = new.category_id and (c.user_id is null or c.user_id = new.user_id)
  ) then
    raise exception 'categoria inválida' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger category_rules_refs before insert or update on public.category_rules
  for each row execute function public.check_rule_category();
create trigger category_rules_updated before update on public.category_rules
  for each row execute function public.set_updated_at();

alter table public.category_rules enable row level security;
create policy "regras próprias" on public.category_rules for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.category_rules from anon;
grant select, insert, update, delete on public.category_rules to authenticated;
