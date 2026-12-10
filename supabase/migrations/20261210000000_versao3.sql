-- LUME · Versão 3
-- 1. Dívidas e empréstimos: "emprestei R$ 200 para a Ana", com lembrete para cobrar.
-- 2. Foto do perfil: imagem pequena (JPEG, já reduzida no app) em profiles.avatar_url.
-- 3. Compartilhar com outra pessoa do LUME: lista, meta ou agenda da casa. Quem
--    participa vê e altera os itens; entra por link (WhatsApp) ou convite por e-mail.
-- Valores sempre em centavos inteiros (bigint).

-- ─── 1. Dívidas e empréstimos ───────────────────────────────────────────────
create table public.loans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- lent = emprestei (a pessoa me deve) · borrowed = peguei emprestado (eu devo)
  direction text not null check (direction in ('lent', 'borrowed')),
  person text not null check (char_length(btrim(person)) between 1 and 60),
  amount_cents bigint not null check (amount_cents between 1 and 100000000000),
  description text not null default '' check (char_length(description) <= 120),
  started_on date not null,
  due_on date,
  -- pagamentos parciais: [{ "on": "AAAA-MM-DD", "cents": 5000 }]
  payments jsonb not null default '[]'::jsonb check (jsonb_typeof(payments) = 'array' and jsonb_array_length(payments) <= 200),
  settled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index loans_user_id on public.loans (user_id) where deleted_at is null;
create trigger loans_updated before update on public.loans for each row execute function public.set_updated_at();

alter table public.loans enable row level security;
create policy "dados próprios" on public.loans for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.loans from anon;
grant select, insert, update, delete on public.loans to authenticated;

-- ─── 2. Foto do perfil ──────────────────────────────────────────────────────
-- Guardada como data URL (JPEG ~256 px, poucos KB). Limite de tamanho no banco.
alter table public.profiles add constraint profiles_avatar_small
  check (avatar_url is null or (avatar_url like 'data:image/jpeg;base64,%' and char_length(avatar_url) <= 200000));

-- ─── 3. Compartilhados ──────────────────────────────────────────────────────
create table public.shared_spaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('list', 'goal', 'agenda')),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  -- meta: valor-alvo e prazo
  target_cents bigint check (target_cents is null or target_cents between 1 and 100000000000),
  deadline date,
  -- código do link de convite (aleatório, 122 bits)
  invite_code text not null unique default replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger shared_spaces_updated before update on public.shared_spaces for each row execute function public.set_updated_at();

create table public.shared_members (
  space_id uuid not null references public.shared_spaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 40),
  joined_at timestamptz not null default now(),
  primary key (space_id, user_id)
);
create index shared_members_user on public.shared_members (user_id);

create table public.shared_invites (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.shared_spaces (id) on delete cascade,
  email text not null check (email = lower(btrim(email)) and char_length(email) between 3 and 254),
  invited_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (space_id, email)
);

create table public.shared_items (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.shared_spaces (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  done boolean not null default false,
  -- meta: valor guardado por quem participa
  amount_cents bigint check (amount_cents is null or amount_cents between 1 and 100000000000),
  -- agenda: dia e horário
  on_date date,
  at_time text check (at_time is null or at_time ~ '^([01]\d|2[0-3]):[0-5]\d$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index shared_items_space on public.shared_items (space_id);
create trigger shared_items_updated before update on public.shared_items for each row execute function public.set_updated_at();

-- Quem participa (sem passar pelo RLS, para a política não chamar a si mesma).
create function public.is_space_member(space uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.shared_members m where m.space_id = space and m.user_id = auth.uid())
$$;

-- Quem cria o espaço já entra como participante.
create function public.shared_space_owner_joins() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.shared_members (space_id, user_id, display_name)
  values (new.id, new.owner_id, coalesce((select p.display_name from public.profiles p where p.id = new.owner_id), ''));
  return new;
end $$;
create trigger shared_spaces_owner_joins after insert on public.shared_spaces for each row execute function public.shared_space_owner_joins();

-- Limites: até 20 participantes e 1000 itens por espaço; até 30 espaços por pessoa.
-- (space_id lido via jsonb: shared_spaces não tem esse campo)
create function public.shared_limits() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'shared_spaces' then
    if (select count(*) from public.shared_spaces where owner_id = new.owner_id) >= 30 then
      raise exception 'limite de compartilhados' using errcode = 'check_violation';
    end if;
  elsif tg_table_name = 'shared_members' then
    if (select count(*) from public.shared_members m where m.space_id = (to_jsonb(new) ->> 'space_id')::uuid) >= 20 then
      raise exception 'limite de participantes' using errcode = 'check_violation';
    end if;
  elsif (select count(*) from public.shared_items i where i.space_id = (to_jsonb(new) ->> 'space_id')::uuid) >= 1000 then
    raise exception 'limite de itens' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger shared_items_limit before insert on public.shared_items for each row execute function public.shared_limits();
create trigger shared_members_limit before insert on public.shared_members for each row execute function public.shared_limits();
create trigger shared_spaces_limit before insert on public.shared_spaces for each row execute function public.shared_limits();

alter table public.shared_spaces enable row level security;
alter table public.shared_members enable row level security;
alter table public.shared_invites enable row level security;
alter table public.shared_items enable row level security;

create policy "participantes veem" on public.shared_spaces for select to authenticated using (public.is_space_member(id));
create policy "cria como dono" on public.shared_spaces for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "dono altera" on public.shared_spaces for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "dono apaga" on public.shared_spaces for delete to authenticated using (owner_id = (select auth.uid()));

create policy "participantes veem" on public.shared_members for select to authenticated using (public.is_space_member(space_id));
-- sair do espaço, ou o dono remover alguém (o dono não sai: ele apaga o espaço)
create policy "sair ou remover" on public.shared_members for delete to authenticated using (
  (user_id = (select auth.uid()) and not exists (select 1 from public.shared_spaces s where s.id = space_id and s.owner_id = user_id))
  or exists (select 1 from public.shared_spaces s where s.id = space_id and s.owner_id = (select auth.uid()) and user_id <> s.owner_id)
);

create policy "participantes veem" on public.shared_invites for select to authenticated using (public.is_space_member(space_id));
create policy "participantes convidam" on public.shared_invites for insert to authenticated
  with check (public.is_space_member(space_id) and invited_by = (select auth.uid()));
create policy "participantes cancelam" on public.shared_invites for delete to authenticated using (public.is_space_member(space_id));

create policy "participantes usam" on public.shared_items for all to authenticated
  using (public.is_space_member(space_id))
  with check (public.is_space_member(space_id));
-- o item fica no nome de quem criou (ninguém cria em nome de outra pessoa)
create policy "autor é quem cria" on public.shared_items as restrictive for insert to authenticated
  with check (created_by = (select auth.uid()));

revoke all on public.shared_spaces, public.shared_members, public.shared_invites, public.shared_items from anon;
grant select, insert, update, delete on public.shared_spaces to authenticated;
grant select, delete on public.shared_members to authenticated;
grant select, insert, delete on public.shared_invites to authenticated;
grant select, insert, update, delete on public.shared_items to authenticated;
-- quem participa não troca o dono nem o código do convite
revoke update on public.shared_spaces from authenticated;
grant update (name, target_cents, deadline) on public.shared_spaces to authenticated;
revoke update on public.shared_items from authenticated;
grant update (title, done, amount_cents, on_date, at_time) on public.shared_items to authenticated;

-- ─── Funções que o app chama (cada uma confere quem está logado) ────────────
-- Antes de entrar por um link: nome e tipo do espaço e quem convidou.
create function public.shared_preview(code text)
returns table (space_id uuid, kind text, name text, owner_name text, already_member boolean)
language sql stable security definer set search_path = '' as $$
  select s.id, s.kind, s.name, coalesce(p.display_name, ''),
    exists (select 1 from public.shared_members m where m.space_id = s.id and m.user_id = auth.uid())
  from public.shared_spaces s left join public.profiles p on p.id = s.owner_id
  where auth.uid() is not null and s.invite_code = code
$$;

-- Entrar pelo link do convite.
create function public.shared_join(code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare sid uuid;
begin
  if auth.uid() is null then raise exception 'sem login' using errcode = 'insufficient_privilege'; end if;
  select id into sid from public.shared_spaces where invite_code = code;
  if sid is null then return null; end if;
  insert into public.shared_members (space_id, user_id, display_name)
  values (sid, auth.uid(), coalesce((select p.display_name from public.profiles p where p.id = auth.uid()), ''))
  on conflict do nothing;
  delete from public.shared_invites i where i.space_id = sid and i.email = (select lower(u.email) from auth.users u where u.id = auth.uid());
  return sid;
end $$;

-- Convites por e-mail para a pessoa logada.
create function public.shared_my_invites()
returns table (invite_id uuid, space_id uuid, kind text, name text, invited_by_name text)
language sql stable security definer set search_path = '' as $$
  select i.id, s.id, s.kind, s.name, coalesce(p.display_name, '')
  from public.shared_invites i
  join public.shared_spaces s on s.id = i.space_id
  left join public.profiles p on p.id = i.invited_by
  where auth.uid() is not null and i.email = (select lower(u.email) from auth.users u where u.id = auth.uid())
$$;

-- Aceitar (ok = true) ou recusar um convite por e-mail.
create function public.shared_answer_invite(invite uuid, ok boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare sid uuid;
begin
  select i.space_id into sid from public.shared_invites i
  where i.id = invite and i.email = (select lower(u.email) from auth.users u where u.id = auth.uid());
  if sid is null then return null; end if;
  delete from public.shared_invites where id = invite;
  if ok then
    insert into public.shared_members (space_id, user_id, display_name)
    values (sid, auth.uid(), coalesce((select p.display_name from public.profiles p where p.id = auth.uid()), ''))
    on conflict do nothing;
  end if;
  return sid;
end $$;

-- Só pessoas logadas chamam estas funções (o RLS das tabelas continua valendo).
revoke all on function public.is_space_member(uuid), public.shared_preview(text), public.shared_join(text),
  public.shared_my_invites(), public.shared_answer_invite(uuid, boolean) from public, anon;
grant execute on function public.is_space_member(uuid), public.shared_preview(text), public.shared_join(text),
  public.shared_my_invites(), public.shared_answer_invite(uuid, boolean) to authenticated;
revoke all on function public.shared_space_owner_joins(), public.shared_limits() from public, anon, authenticated;
