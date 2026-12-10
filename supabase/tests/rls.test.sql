-- Testes de segurança: a pessoa A nunca lê nem altera dados da pessoa B.
\set ON_ERROR_STOP on
set client_min_messages = warning;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'a@teste.local', '{"display_name":"Ana"}'),
  ('00000000-0000-0000-0000-00000000000b', 'b@teste.local', '{}');

create function pg_temp.as_user(uid text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', uid, false);
$$;
create function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin
  if not ok then raise exception 'FALHOU: %', what; end if;
  raise notice 'ok: %', what;
end $$;
set client_min_messages = notice;

-- cadastro cria perfil, preferências e carteira
select pg_temp.check((select count(*) from public.profiles) = 2, 'cadastro cria perfis');
select pg_temp.check((select display_name from public.profiles where id = '00000000-0000-0000-0000-00000000000a') = 'Ana', 'nome do cadastro vai para o perfil');
select pg_temp.check((select count(*) from public.accounts where name = 'Carteira') = 2, 'cadastro cria a carteira');

-- ── como A ──
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;

select pg_temp.check((select count(*) from public.profiles) = 1, 'A só vê o próprio perfil');
select pg_temp.check((select count(*) from public.user_preferences) = 1, 'A só vê as próprias preferências');
select pg_temp.check((select count(*) from public.categories) = 13, 'A vê as categorias padrão');
update public.user_preferences set accent = 'rosa', color_mode = 'light';
select pg_temp.check((select accent from public.user_preferences) = 'rosa', 'A altera as próprias preferências');

insert into public.transactions (user_id, client_id, type, amount_cents, description, category_id, account_id, purchase_on, source, raw_input)
select auth.uid(), '11111111-1111-1111-1111-111111111111', 'expense', 8000, 'Mc Donalds',
  (select id from public.categories where name = 'Alimentação' and user_id is null),
  (select id from public.accounts limit 1), current_date, 'quick_entry', 'Mc Donalds - 80 reais';
select pg_temp.check((select amount_cents from public.transactions) = 8000, 'A cria lançamento em centavos');

-- reenviar o mesmo client_id (fila offline) não duplica
insert into public.transactions (user_id, client_id, type, amount_cents, description, purchase_on)
values (auth.uid(), '11111111-1111-1111-1111-111111111111', 'expense', 8000, 'Mc Donalds', current_date)
on conflict (user_id, client_id) do nothing;
select pg_temp.check((select count(*) from public.transactions) = 1, 'mesmo client_id não duplica');

-- A não consegue gravar em nome de B
do $$ begin
  insert into public.transactions (user_id, client_id, type, amount_cents, description, purchase_on)
  values ('00000000-0000-0000-0000-00000000000b', gen_random_uuid(), 'expense', 100, 'x', current_date);
  raise exception 'FALHOU: A gravou em nome de B';
exception when insufficient_privilege then raise notice 'ok: A não grava em nome de B';
end $$;

-- A não altera categoria padrão
update public.categories set name = 'Hackeada' where user_id is null;
select pg_temp.check((select count(*) from public.categories where name = 'Hackeada') = 0, 'A não altera categorias padrão');

-- valores inválidos são recusados
do $$ begin
  insert into public.transactions (user_id, client_id, type, amount_cents, description, purchase_on)
  values (auth.uid(), gen_random_uuid(), 'expense', -5, 'x', current_date);
  raise exception 'FALHOU: aceitou valor negativo';
exception when check_violation then raise notice 'ok: valor negativo recusado';
end $$;
reset role;

select set_config('lume.conta_a', (select id::text from public.accounts where user_id = '00000000-0000-0000-0000-00000000000a'), false);

-- ── como B ──
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
set role authenticated;
select pg_temp.check((select count(*) from public.transactions) = 0, 'B não vê lançamentos de A');
update public.transactions set amount_cents = 1;
delete from public.transactions;
select pg_temp.check((select accent from public.user_preferences) = 'roxo', 'B mantém as próprias preferências');

-- B não liga lançamento à carteira de A
do $$ begin
  insert into public.transactions (user_id, client_id, type, amount_cents, description, account_id, purchase_on)
  values (auth.uid(), gen_random_uuid(), 'expense', 100, 'x',
    current_setting('lume.conta_a')::uuid, current_date);
  raise exception 'FALHOU: usou conta de A';
exception when insufficient_privilege then raise notice 'ok: B não usa a conta de A';
end $$;
reset role;

select pg_temp.check((select amount_cents from public.transactions where user_id = '00000000-0000-0000-0000-00000000000a') = 8000, 'B não alterou nem apagou o lançamento de A');

-- ── sem login (anon) ──
select pg_temp.as_user('');
set role anon;
do $$ begin
  perform 1 from public.transactions;
  raise exception 'FALHOU: anon leu lançamentos';
exception when insufficient_privilege then raise notice 'ok: sem login não lê nada';
end $$;
reset role;

-- excluir a conta apaga tudo da pessoa
delete from auth.users where id = '00000000-0000-0000-0000-00000000000a';
select pg_temp.check((select count(*) from public.transactions) = 0 and (select count(*) from public.profiles) = 1, 'excluir usuário apaga os dados dele');

-- ── Etapa 4: parcelas e regras aprendidas ──
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000c', 'c@teste.local');
select pg_temp.check((select count(*) from public.categories where user_id is null) = 13, 'categorias da especificação (13 padrão)');

select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
set role authenticated;
insert into public.transactions (user_id, client_id, type, amount_cents, description, purchase_on, installment_group_id, installment_number, installment_count)
select auth.uid(), gen_random_uuid(), 'expense', 20000, 'Notebook', current_date + (n - 1) * interval '1 month', '22222222-2222-2222-2222-222222222222', n, 3
from generate_series(1, 3) n;
select pg_temp.check((select sum(amount_cents) from public.transactions) = 60000, 'parcelas gravadas');
do $$ begin
  insert into public.transactions (user_id, client_id, type, amount_cents, description, purchase_on, installment_group_id, installment_number, installment_count)
  values (auth.uid(), gen_random_uuid(), 'expense', 100, 'x', current_date, gen_random_uuid(), 4, 3);
  raise exception 'FALHOU: aceitou parcela 4 de 3';
exception when check_violation then raise notice 'ok: parcela inválida recusada';
end $$;

insert into public.category_rules (user_id, pattern, category_id)
values (auth.uid(), 'padaria do joao', (select id from public.categories where name = 'Lazer' and user_id is null));
select pg_temp.check((select count(*) from public.category_rules) = 1, 'C salva regra aprendida');
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
set role authenticated;
select pg_temp.check((select count(*) from public.category_rules) = 0, 'B não vê regras de C');
reset role;

-- ── Etapa 4: contas e cartões ──
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000d', 'd@teste.local');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
set role authenticated;
insert into public.accounts (id, user_id, name, kind, opening_balance_cents)
values ('33333333-3333-3333-3333-333333333333', auth.uid(), 'Banco', 'checking', 150000);
insert into public.cards (id, user_id, account_id, name, limit_cents, closing_day, due_day)
values ('44444444-4444-4444-4444-444444444444', auth.uid(), '33333333-3333-3333-3333-333333333333', 'Roxinho', 500000, 3, 10);
insert into public.transactions (user_id, client_id, type, amount_cents, description, card_id, purchase_on)
values (auth.uid(), gen_random_uuid(), 'expense', 3250, 'Uber', '44444444-4444-4444-4444-444444444444', current_date);
select pg_temp.check((select count(*) from public.transactions where card_id is not null) = 1, 'C lança compra no próprio cartão');
do $$ begin
  insert into public.transactions (user_id, client_id, type, amount_cents, description, account_id, card_id, purchase_on)
  values (auth.uid(), gen_random_uuid(), 'expense', 100, 'x', '33333333-3333-3333-3333-333333333333', '44444444-4444-4444-4444-444444444444', current_date);
  raise exception 'FALHOU: aceitou conta e cartão juntos';
exception when check_violation then raise notice 'ok: conta OU cartão, nunca os dois';
end $$;
do $$ begin
  insert into public.cards (user_id, name, closing_day, due_day) values (auth.uid(), 'x', 32, 10);
  raise exception 'FALHOU: aceitou fechamento no dia 32';
exception when check_violation then raise notice 'ok: dia de fechamento inválido recusado';
end $$;
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
set role authenticated;
select pg_temp.check((select count(*) from public.cards) = 0, 'D não vê cartões de C');
update public.cards set limit_cents = 0;
do $$ begin
  insert into public.transactions (user_id, client_id, type, amount_cents, description, card_id, purchase_on)
  values (auth.uid(), gen_random_uuid(), 'expense', 100, 'x', '44444444-4444-4444-4444-444444444444', current_date);
  raise exception 'FALHOU: D usou cartão de C';
exception when insufficient_privilege then raise notice 'ok: D não usa o cartão de C';
end $$;
do $$ begin
  insert into public.cards (user_id, account_id, name, closing_day, due_day)
  values (auth.uid(), '33333333-3333-3333-3333-333333333333', 'x', 1, 10);
  raise exception 'FALHOU: cartão de D pago pela conta de C';
exception when insufficient_privilege then raise notice 'ok: D não liga cartão à conta de C';
end $$;
reset role;
select pg_temp.check((select limit_cents from public.cards where id = '44444444-4444-4444-4444-444444444444') = 500000, 'D não alterou o cartão de C');

select pg_temp.as_user('');
set role anon;
do $$ begin
  perform 1 from public.cards;
  raise exception 'FALHOU: anon leu cartões';
exception when insufficient_privilege then raise notice 'ok: sem login não lê cartões';
end $$;
reset role;

-- ── Etapa 5: pagamento de fatura, transferências e histórico ──
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
set role authenticated;
insert into public.accounts (id, user_id, name, kind) values ('55555555-5555-5555-5555-555555555555', auth.uid(), 'Poupança', 'savings');
insert into public.transactions (user_id, client_id, type, amount_cents, description, account_id, to_account_id, purchase_on)
values (auth.uid(), gen_random_uuid(), 'transfer', 50000, 'Transferência', '33333333-3333-3333-3333-333333333333', '55555555-5555-5555-5555-555555555555', current_date);
insert into public.transactions (user_id, client_id, type, amount_cents, description, account_id, to_card_id, statement_month, purchase_on)
values (auth.uid(), gen_random_uuid(), 'payment', 3250, 'Fatura', '33333333-3333-3333-3333-333333333333', '44444444-4444-4444-4444-444444444444', '2026-12', current_date);
select pg_temp.check((select count(*) from public.transactions where type in ('transfer', 'payment')) = 2, 'C registra transferência e pagamento de fatura');
do $$ begin
  insert into public.transactions (user_id, client_id, type, amount_cents, description, account_id, to_account_id, purchase_on)
  values (auth.uid(), gen_random_uuid(), 'transfer', 1, 'x', '33333333-3333-3333-3333-333333333333', '33333333-3333-3333-3333-333333333333', current_date);
  raise exception 'FALHOU: transferência para a mesma conta';
exception when check_violation then raise notice 'ok: transferência para a mesma conta recusada';
end $$;
do $$ begin
  insert into public.transactions (user_id, client_id, type, amount_cents, description, to_card_id, purchase_on)
  values (auth.uid(), gen_random_uuid(), 'payment', 1, 'x', '44444444-4444-4444-4444-444444444444', current_date);
  raise exception 'FALHOU: pagamento sem fatura';
exception when check_violation then raise notice 'ok: pagamento precisa dizer qual fatura';
end $$;
do $$ begin
  insert into public.transactions (user_id, client_id, type, amount_cents, description, to_account_id, purchase_on)
  values (auth.uid(), gen_random_uuid(), 'expense', 1, 'x', '55555555-5555-5555-5555-555555555555', current_date);
  raise exception 'FALHOU: despesa com conta de destino';
exception when check_violation then raise notice 'ok: despesa não tem conta de destino';
end $$;
insert into public.monthly_reports (user_id, month, snapshot) values (auth.uid(), '2026-11-01', '{"expenseCents": 1000}');
select pg_temp.check((select count(*) from public.monthly_reports) = 1, 'C guarda o fechamento de novembro');
do $$ begin
  insert into public.monthly_reports (user_id, month, snapshot) values (auth.uid(), '2026-11-15', '{}');
  raise exception 'FALHOU: mês fora do dia 1';
exception when check_violation then raise notice 'ok: fechamento é por mês (dia 1)';
end $$;
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
set role authenticated;
select pg_temp.check((select count(*) from public.monthly_reports) = 0, 'D não vê fechamentos de C');
do $$ begin
  insert into public.transactions (user_id, client_id, type, amount_cents, description, to_card_id, statement_month, purchase_on)
  values (auth.uid(), gen_random_uuid(), 'payment', 1, 'x', '44444444-4444-4444-4444-444444444444', '2026-12', current_date);
  raise exception 'FALHOU: D pagou fatura do cartão de C';
exception when insufficient_privilege then raise notice 'ok: D não paga fatura do cartão de C';
end $$;
do $$ begin
  insert into public.transactions (user_id, client_id, type, amount_cents, description, to_account_id, purchase_on)
  values (auth.uid(), gen_random_uuid(), 'transfer', 1, 'x', '55555555-5555-5555-5555-555555555555', current_date);
  raise exception 'FALHOU: D transferiu para a conta de C';
exception when insufficient_privilege then raise notice 'ok: D não transfere para a conta de C';
end $$;
reset role;

-- ── Etapa 6: Planner (tarefas e listas) ──
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
set role authenticated;
insert into public.task_lists (id, user_id, name, color) values ('66666666-6666-6666-6666-666666666666', auth.uid(), 'Casa', 'verde');
insert into public.tasks (id, user_id, list_id, title, priority, due_on, due_time, recurrence_rule, subtasks)
values ('77777777-7777-7777-7777-777777777777', auth.uid(), '66666666-6666-6666-6666-666666666666', 'Academia', 2, '2026-12-07', '07:00',
        'FREQ=WEEKLY;BYDAY=MO,WE', '[{"id":"s1","title":"Alongar","done":false}]');
select pg_temp.check((select count(*) from public.tasks) = 1, 'C cria tarefa com lista, horário, repetição e subtarefas');
do $$ begin
  insert into public.tasks (user_id, title, due_time) values (auth.uid(), 'x', '10:00');
  raise exception 'FALHOU: horário sem data';
exception when check_violation then raise notice 'ok: horário exige data';
end $$;
do $$ begin
  insert into public.tasks (user_id, title, recurrence_rule) values (auth.uid(), 'x', 'FREQ=DAILY');
  raise exception 'FALHOU: repetição sem data';
exception when check_violation then raise notice 'ok: repetição exige data';
end $$;
do $$ begin
  insert into public.tasks (user_id, title, due_on, recurrence_rule) values (auth.uid(), 'x', current_date, 'FREQ=SECONDLY');
  raise exception 'FALHOU: regra inválida';
exception when check_violation then raise notice 'ok: regra de repetição inválida recusada';
end $$;
do $$ begin
  insert into public.tasks (user_id, title, priority) values (auth.uid(), '   ', 0);
  raise exception 'FALHOU: tarefa sem título';
exception when check_violation then raise notice 'ok: tarefa precisa de título';
end $$;
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
set role authenticated;
select pg_temp.check((select count(*) from public.tasks) = 0, 'D não vê tarefas de C');
select pg_temp.check((select count(*) from public.task_lists) = 0, 'D não vê listas de C');
update public.tasks set title = 'invadido';
delete from public.task_lists;
do $$ begin
  insert into public.tasks (user_id, list_id, title) values (auth.uid(), '66666666-6666-6666-6666-666666666666', 'x');
  raise exception 'FALHOU: D usou lista de C';
exception when insufficient_privilege then raise notice 'ok: D não coloca tarefa na lista de C';
end $$;
do $$ begin
  insert into public.tasks (user_id, title) values ('00000000-0000-0000-0000-00000000000c', 'x');
  raise exception 'FALHOU: D criou tarefa em nome de C';
exception when insufficient_privilege then raise notice 'ok: D não cria tarefa em nome de C';
end $$;
reset role;
select pg_temp.check((select title from public.tasks where id = '77777777-7777-7777-7777-777777777777') = 'Academia', 'D não alterou a tarefa de C');
select pg_temp.check((select count(*) from public.task_lists) = 1, 'D não apagou a lista de C');

select pg_temp.as_user('');
set role anon;
do $$ begin
  perform 1 from public.tasks;
  raise exception 'FALHOU: anon leu tarefas';
exception when insufficient_privilege then raise notice 'ok: sem login não lê tarefas';
end $$;
reset role;

-- ── Etapa 6 (2ª parte): hábitos, rotinas e notas ──
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
set role authenticated;
insert into public.habits (id, user_id, name, icon, color, schedule, target, unit)
values ('88888888-8888-8888-8888-888888888888', auth.uid(), 'Beber água', 'water', 'azul', 'daily', 8, 'copos');
insert into public.habit_logs (habit_id, user_id, log_date, value) values ('88888888-8888-8888-8888-888888888888', auth.uid(), '2026-12-04', 3);
insert into public.habit_logs (habit_id, user_id, log_date, value) values ('88888888-8888-8888-8888-888888888888', auth.uid(), '2026-12-04', 5)
  on conflict (habit_id, log_date) do update set value = excluded.value;
select pg_temp.check((select value from public.habit_logs) = 5, 'C registra hábito; reenviar o dia atualiza sem duplicar');
insert into public.routines (id, user_id, name, start_time, days, steps, color)
values ('99999999-9999-9999-9999-999999999999', auth.uid(), 'Manhã', '06:30', '{1,2,3,4,5}', '[{"id":"a","title":"Alongar"}]', 'rosa');
insert into public.routine_logs (routine_id, user_id, log_date, done) values ('99999999-9999-9999-9999-999999999999', auth.uid(), '2026-12-04', '["a"]');
insert into public.notes (user_id, title, body, pinned) values (auth.uid(), 'Ideias', 'Viagem em julho', true);
select pg_temp.check((select count(*) from public.routines) = 1 and (select count(*) from public.notes) = 1, 'C cria rotina, registro do dia e nota');
do $$ begin
  insert into public.habits (user_id, name, icon, color, schedule) values (auth.uid(), 'x', 'water', 'azul', 'weekly:9');
  raise exception 'FALHOU: frequência inválida';
exception when check_violation then raise notice 'ok: frequência de hábito inválida recusada';
end $$;
do $$ begin
  insert into public.routines (user_id, name, days, steps, color) values (auth.uid(), 'x', '{1}', '[]', 'rosa');
  raise exception 'FALHOU: rotina sem passos';
exception when check_violation then raise notice 'ok: rotina precisa de passos';
end $$;
do $$ begin
  insert into public.routines (user_id, name, days, steps, color) values (auth.uid(), 'x', '{8}', '[{"id":"a","title":"x"}]', 'rosa');
  raise exception 'FALHOU: dia inválido';
exception when check_violation then raise notice 'ok: dia da semana inválido recusado';
end $$;
do $$ begin
  insert into public.notes (user_id, title, body) values (auth.uid(), ' ', ' ');
  raise exception 'FALHOU: nota vazia';
exception when check_violation then raise notice 'ok: nota vazia recusada';
end $$;
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
set role authenticated;
select pg_temp.check((select count(*) from public.habits) + (select count(*) from public.habit_logs) + (select count(*) from public.routines)
  + (select count(*) from public.routine_logs) + (select count(*) from public.notes) = 0, 'D não vê hábitos, rotinas, registros nem notas de C');
update public.notes set body = 'invadido';
delete from public.habit_logs;
do $$ begin
  insert into public.habit_logs (habit_id, user_id, log_date, value) values ('88888888-8888-8888-8888-888888888888', auth.uid(), '2026-12-05', 1);
  raise exception 'FALHOU: D registrou no hábito de C';
exception when insufficient_privilege then raise notice 'ok: D não registra no hábito de C';
end $$;
do $$ begin
  insert into public.routine_logs (routine_id, user_id, log_date) values ('99999999-9999-9999-9999-999999999999', auth.uid(), '2026-12-05');
  raise exception 'FALHOU: D registrou na rotina de C';
exception when insufficient_privilege then raise notice 'ok: D não registra na rotina de C';
end $$;
reset role;
select pg_temp.check((select body from public.notes) = 'Viagem em julho' and (select count(*) from public.habit_logs) = 1, 'D não alterou nota nem apagou registros de C');

select pg_temp.as_user('');
set role anon;
do $$ begin
  perform 1 from public.notes;
  raise exception 'FALHOU: anon leu notas';
exception when insufficient_privilege then raise notice 'ok: sem login não lê notas';
end $$;
reset role;

-- ── Etapa 7: Agenda ──
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
set role authenticated;
insert into public.calendar_events (id, user_id, title, kind, starts_on, start_time, ends_on, end_time)
values ('aaaaaaaa-0000-0000-0000-00000000000a', auth.uid(), 'Dentista', 'medical', '2026-12-11', '15:00', '2026-12-11', '16:00');
insert into public.calendar_events (user_id, title, kind, starts_on, ends_on, recurrence_rule, amount_cents, done_dates)
values (auth.uid(), 'Conta de luz', 'bill', '2026-12-10', '2026-12-10', 'FREQ=MONTHLY;BYMONTHDAY=10', 18000, '{2026-12-10}');
select pg_temp.check((select count(*) from public.calendar_events) = 2, 'C cria compromisso e vencimento que repete');
do $$ begin
  insert into public.calendar_events (user_id, title, kind, starts_on, start_time, ends_on, end_time) values (auth.uid(), 'x', 'meeting', '2026-12-11', '15:00', '2026-12-11', '14:00');
  raise exception 'FALHOU: fim antes do início';
exception when check_violation then raise notice 'ok: compromisso que termina antes de começar é recusado';
end $$;
do $$ begin
  insert into public.calendar_events (user_id, title, kind, starts_on, ends_on) values (auth.uid(), 'x', 'trip', '2026-12-11', '2026-12-10');
  raise exception 'FALHOU: período invertido';
exception when check_violation then raise notice 'ok: viagem com volta antes da ida é recusada';
end $$;
do $$ begin
  insert into public.calendar_events (user_id, title, kind, starts_on, ends_on, amount_cents) values (auth.uid(), 'x', 'meeting', '2026-12-11', '2026-12-11', 100);
  raise exception 'FALHOU: valor fora de vencimento';
exception when check_violation then raise notice 'ok: valor só em vencimentos';
end $$;
do $$ begin
  insert into public.calendar_events (user_id, title, kind, starts_on, ends_on, source) values (auth.uid(), 'x', 'other', '2026-12-11', '2026-12-11', 'google');
  raise exception 'FALHOU: evento externo sem id';
exception when check_violation then raise notice 'ok: evento do Google precisa do id externo';
end $$;
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
set role authenticated;
select pg_temp.check((select count(*) from public.calendar_events) = 0, 'D não vê a agenda de C');
update public.calendar_events set title = 'invadido';
delete from public.calendar_events;
do $$ begin
  insert into public.calendar_events (user_id, title, kind, starts_on, ends_on) values ('00000000-0000-0000-0000-00000000000c', 'x', 'other', '2026-12-11', '2026-12-11');
  raise exception 'FALHOU: D criou na agenda de C';
exception when insufficient_privilege then raise notice 'ok: D não cria compromisso na agenda de C';
end $$;
reset role;
select pg_temp.check((select count(*) from public.calendar_events where title = 'Dentista') = 1, 'D não alterou nem apagou a agenda de C');

select pg_temp.as_user('');
set role anon;
do $$ begin
  perform 1 from public.calendar_events;
  raise exception 'FALHOU: anon leu a agenda';
exception when insufficient_privilege then raise notice 'ok: sem login não lê a agenda';
end $$;
reset role;

-- ── Etapa 8: Metas e projetos ──
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
set role authenticated;
insert into public.projects (id, user_id, name, color, budget_cents, starts_on, ends_on)
values ('bbbbbbbb-0000-0000-0000-00000000000b', auth.uid(), 'Mudança', 'azul', 300000, '2026-12-01', '2027-02-28');
insert into public.goals (id, user_id, project_id, name, kind, icon, color, target_cents, target_on, steps)
values ('cccccccc-0000-0000-0000-00000000000c', auth.uid(), 'bbbbbbbb-0000-0000-0000-00000000000b', 'Caução', 'financial', 'move', 'verde', 450000, '2027-02-01', '[{"id":"s1","title":"Ver imóveis","done":false}]');
insert into public.goals (id, user_id, name, kind, icon, color, budget_cents)
values ('dddddddd-0000-0000-0000-00000000000d', auth.uid(), 'Curso de inglês', 'personal', 'course', 'rosa', 180000);
insert into public.goal_contributions (user_id, goal_id, amount_cents, contributed_on) values (auth.uid(), 'cccccccc-0000-0000-0000-00000000000c', 50000, '2026-12-04');
insert into public.goal_contributions (user_id, goal_id, amount_cents, contributed_on, note) values (auth.uid(), 'cccccccc-0000-0000-0000-00000000000c', -10000, '2026-12-05', 'retirada');
insert into public.tasks (user_id, title, project_id, goal_id) values (auth.uid(), 'Separar caixas', 'bbbbbbbb-0000-0000-0000-00000000000b', 'cccccccc-0000-0000-0000-00000000000c');
select pg_temp.check((select sum(amount_cents) from public.goal_contributions) = 40000, 'C cria projeto, metas, aportes e tarefa ligada');
do $$ begin
  insert into public.goals (user_id, name, kind, icon, color) values (auth.uid(), 'x', 'financial', 'other', 'azul');
  raise exception 'FALHOU: meta financeira sem valor';
exception when check_violation then raise notice 'ok: meta financeira precisa do valor a juntar';
end $$;
do $$ begin
  insert into public.goal_contributions (user_id, goal_id, amount_cents, contributed_on) values (auth.uid(), 'dddddddd-0000-0000-0000-00000000000d', 100, '2026-12-04');
  raise exception 'FALHOU: aporte em meta pessoal';
exception when insufficient_privilege then raise notice 'ok: aporte só em meta financeira';
end $$;
do $$ begin
  insert into public.goal_contributions (user_id, goal_id, amount_cents, contributed_on) values (auth.uid(), 'cccccccc-0000-0000-0000-00000000000c', 0, '2026-12-04');
  raise exception 'FALHOU: aporte zerado';
exception when check_violation then raise notice 'ok: aporte de valor zero é recusado';
end $$;
do $$ begin
  insert into public.projects (user_id, name, color, starts_on, ends_on) values (auth.uid(), 'x', 'azul', '2027-01-10', '2027-01-01');
  raise exception 'FALHOU: projeto com entrega antes do início';
exception when check_violation then raise notice 'ok: projeto com entrega antes do início é recusado';
end $$;
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
set role authenticated;
select pg_temp.check((select count(*) from public.goals) + (select count(*) from public.projects) + (select count(*) from public.goal_contributions) = 0, 'D não vê metas, projetos nem aportes de C');
update public.goals set name = 'invadido';
update public.projects set name = 'invadido';
delete from public.goal_contributions;
do $$ begin
  insert into public.tasks (user_id, title, goal_id) values (auth.uid(), 'x', 'cccccccc-0000-0000-0000-00000000000c');
  raise exception 'FALHOU: D ligou tarefa à meta de C';
exception when insufficient_privilege then raise notice 'ok: D não liga tarefa à meta de C';
end $$;
do $$ begin
  insert into public.tasks (user_id, title, project_id) values (auth.uid(), 'x', 'bbbbbbbb-0000-0000-0000-00000000000b');
  raise exception 'FALHOU: D ligou tarefa ao projeto de C';
exception when insufficient_privilege then raise notice 'ok: D não liga tarefa ao projeto de C';
end $$;
do $$ begin
  insert into public.goals (user_id, project_id, name, kind, icon, color) values (auth.uid(), 'bbbbbbbb-0000-0000-0000-00000000000b', 'x', 'personal', 'other', 'azul');
  raise exception 'FALHOU: D ligou meta ao projeto de C';
exception when insufficient_privilege then raise notice 'ok: D não liga meta ao projeto de C';
end $$;
do $$ begin
  insert into public.goal_contributions (user_id, goal_id, amount_cents, contributed_on) values (auth.uid(), 'cccccccc-0000-0000-0000-00000000000c', 100, '2026-12-04');
  raise exception 'FALHOU: D fez aporte na meta de C';
exception when insufficient_privilege then raise notice 'ok: D não faz aporte na meta de C';
end $$;
reset role;
select pg_temp.check((select count(*) from public.goals where name = 'Caução') = 1 and (select count(*) from public.goal_contributions) = 2, 'D não alterou metas nem apagou aportes de C');

select pg_temp.as_user('');
set role anon;
do $$ begin
  perform 1 from public.goals;
  raise exception 'FALHOU: anon leu metas';
exception when insufficient_privilege then raise notice 'ok: sem login não lê metas';
end $$;
reset role;

-- ── Etapa 9: Notificações ──
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
set role authenticated;
insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values (auth.uid(), 'https://push.exemplo.test/abc', 'chave', 'segredo');
insert into public.notification_settings (user_id, settings) values (auth.uid(), '{"bills":{"on":true}}');
insert into public.notifications (user_id, key, kind, title, body, url, scheduled_for)
values (auth.uid(), 'bill:x:pre', 'bill', 'Vence amanhã', 'Conta de luz', '/agenda', now() + interval '1 day')
on conflict (user_id, key) do update set title = excluded.title, scheduled_for = excluded.scheduled_for;
insert into public.notifications (user_id, key, kind, title, body, url, scheduled_for)
values (auth.uid(), 'bill:x:pre', 'bill', 'Vence amanhã', 'Conta de luz · R$ 180,00', '/agenda', now() + interval '1 day')
on conflict (user_id, key) do update set body = excluded.body;
select pg_temp.check((select count(*) from public.notifications) = 1, 'C agenda um aviso; reenviar a mesma chave não duplica');
do $$ begin
  update public.notifications set sent_at = now();
  raise exception 'FALHOU: app marcou como enviado';
exception when insufficient_privilege then raise notice 'ok: o app não marca aviso como enviado (só o servidor)';
end $$;
do $$ begin
  insert into public.notifications (user_id, key, kind, title, url, scheduled_for) values (auth.uid(), 'y', 'bill', 'x', 'https://golpe.test', now());
  raise exception 'FALHOU: link externo';
exception when check_violation then raise notice 'ok: aviso só leva para dentro do app';
end $$;
do $$ begin
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values (auth.uid(), 'http://inseguro.test', 'k', 'a');
  raise exception 'FALHOU: endpoint sem https';
exception when check_violation then raise notice 'ok: assinatura de push só com https';
end $$;
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
set role authenticated;
select pg_temp.check((select count(*) from public.notifications) + (select count(*) from public.push_subscriptions) + (select count(*) from public.notification_settings) = 0, 'D não vê avisos, aparelhos nem preferências de C');
update public.notification_settings set settings = '{}';
delete from public.push_subscriptions;
delete from public.notifications;
do $$ begin
  insert into public.notifications (user_id, key, kind, title, scheduled_for) values ('00000000-0000-0000-0000-00000000000c', 'z', 'bill', 'golpe', now());
  raise exception 'FALHOU: D agendou aviso para C';
exception when insufficient_privilege then raise notice 'ok: D não agenda aviso para C';
end $$;
reset role;
select pg_temp.check((select count(*) from public.notifications) = 1 and (select count(*) from public.push_subscriptions) = 1 and (select settings ? 'bills' from public.notification_settings), 'D não apagou nem alterou nada de C');

select pg_temp.as_user('');
set role anon;
do $$ begin
  perform 1 from public.push_subscriptions;
  raise exception 'FALHOU: anon leu assinaturas';
exception when insufficient_privilege then raise notice 'ok: sem login não lê assinaturas de push';
end $$;
reset role;

-- Etapa 10: limite do assistente (só o servidor soma; cada um lê só o próprio uso)
reset role;
select pg_temp.check(public.assistant_take_quota('00000000-0000-0000-0000-00000000000c', 2), 'cota: 1ª chamada dentro do limite');
select pg_temp.check(public.assistant_take_quota('00000000-0000-0000-0000-00000000000c', 2), 'cota: 2ª chamada dentro do limite');
select pg_temp.check(not public.assistant_take_quota('00000000-0000-0000-0000-00000000000c', 2), 'cota: 3ª chamada passa do limite');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
set role authenticated;
select pg_temp.check((select requests from public.assistant_usage) = 3, 'C vê o próprio uso do assistente');
do $$ begin
  perform public.assistant_take_quota(auth.uid(), 1000000);
  raise exception 'FALHOU: app chamou a cota direto';
exception when insufficient_privilege then raise notice 'ok: o app não mexe na própria cota';
end $$;
do $$ begin
  update public.assistant_usage set requests = 0;
  raise exception 'FALHOU: app zerou a cota';
exception when insufficient_privilege then raise notice 'ok: o app não zera a cota';
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
set role authenticated;
select pg_temp.check((select count(*) from public.assistant_usage) = 0, 'D não vê o uso de C');
reset role;

-- Etapa 11: integração bancária (só o servidor grava; a pessoa lê e só vincula)
reset role;
insert into public.bank_connections (id, user_id, provider, provider_item_id, institution, status)
  values ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000c', 'pluggy', 'item-c', 'Banco C', 'active');
insert into public.bank_accounts (id, user_id, connection_id, provider_account_id, kind, name, balance_cents)
  values ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-0000000000b1', 'acc-c', 'checking', 'Conta C', 150000);
insert into public.bank_transactions (user_id, account_id, provider_transaction_id, direction, amount_cents, description, purchase_on, posted_on, status)
  values ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-0000000000b2', 'tx-1', 'debit', 8000, 'IFOOD', '2026-12-01', '2026-12-02', 'posted');
do $$ begin
  insert into public.bank_transactions (user_id, account_id, provider_transaction_id, direction, amount_cents, description, purchase_on, posted_on, status)
    values ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-0000000000b2', 'tx-1', 'debit', 8000, 'IFOOD', '2026-12-01', '2026-12-02', 'posted');
  raise exception 'FALHOU: mesma movimentação gravada duas vezes';
exception when unique_violation then raise notice 'ok: importar de novo não duplica a movimentação do banco';
end $$;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
set role authenticated;
select pg_temp.check((select count(*) from public.bank_transactions) = 1 and (select count(*) from public.bank_accounts) = 1, 'C vê as próprias contas e movimentações do banco');
update public.bank_accounts set linked_method_id = '00000000-0000-0000-0000-0000000000b9';
select pg_temp.check((select linked_method_id from public.bank_accounts) = '00000000-0000-0000-0000-0000000000b9', 'C vincula a conta do banco a uma conta do LUME');
do $$ begin
  update public.bank_accounts set balance_cents = 999999999;
  raise exception 'FALHOU: app alterou saldo do banco';
exception when insufficient_privilege then raise notice 'ok: o app não altera o saldo vindo do banco';
end $$;
do $$ begin
  insert into public.bank_connections (user_id, provider, provider_item_id, status) values (auth.uid(), 'pluggy', 'falso', 'active');
  raise exception 'FALHOU: app criou conexão bancária';
exception when insufficient_privilege then raise notice 'ok: só o servidor registra conexões bancárias';
end $$;
do $$ begin
  delete from public.bank_transactions;
  raise exception 'FALHOU: app apagou movimentação do banco';
exception when insufficient_privilege then raise notice 'ok: o app não apaga movimentações do banco';
end $$;
insert into public.transactions (user_id, client_id, type, amount_cents, description, purchase_on, import_key)
  values (auth.uid(), '00000000-0000-0000-0000-0000000000b3', 'expense', 8000, 'iFood', '2026-12-01', 'pluggy:tx-1');
do $$ begin
  insert into public.transactions (user_id, client_id, type, amount_cents, description, purchase_on, import_key)
    values (auth.uid(), '00000000-0000-0000-0000-0000000000b4', 'expense', 8000, 'iFood', '2026-12-01', 'pluggy:tx-1');
  raise exception 'FALHOU: movimentação importada virou dois lançamentos';
exception when unique_violation then raise notice 'ok: uma movimentação importada vira só um lançamento';
end $$;
update public.transactions set deleted_at = now() where client_id = '00000000-0000-0000-0000-0000000000b3';
insert into public.transactions (user_id, client_id, type, amount_cents, description, purchase_on, import_key)
  values (auth.uid(), '00000000-0000-0000-0000-0000000000b5', 'expense', 8000, 'iFood', '2026-12-01', 'pluggy:tx-1');
select pg_temp.check(true, 'importar de novo depois de excluir o lançamento');
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
set role authenticated;
select pg_temp.check((select count(*) from public.bank_connections) = 0 and (select count(*) from public.bank_transactions) = 0, 'D não vê os dados bancários de C');
update public.bank_accounts set linked_method_id = null;
reset role;
select pg_temp.check((select linked_method_id from public.bank_accounts) is not null, 'D não altera o vínculo de C');
delete from public.bank_connections where id = '00000000-0000-0000-0000-0000000000b1';
select pg_temp.check((select count(*) from public.bank_transactions) = 0 and (select count(*) from public.bank_accounts) = 0, 'revogar a conexão apaga contas e movimentações do banco');
select pg_temp.check((select count(*) from public.transactions where import_key = 'pluggy:tx-1' and deleted_at is null) = 1, 'lançamentos já importados continuam depois de revogar');

-- Google Agenda: autorização só no servidor; marca de sincronização com o relógio do banco
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
insert into public.google_calendar_links (user_id, refresh_token, status) values ('00000000-0000-0000-0000-00000000000d', 'segredo', 'active');
set role authenticated;
do $$ begin
  perform * from public.google_calendar_links;
  raise exception 'FALHOU: app leu o token do Google';
exception when insufficient_privilege then raise notice 'ok: o app não lê o token do Google';
end $$;
do $$ begin
  insert into public.google_calendar_links (user_id, refresh_token) values (auth.uid(), 'x');
  raise exception 'FALHOU: app gravou autorização do Google';
exception when insufficient_privilege then raise notice 'ok: só o servidor grava a autorização do Google';
end $$;
insert into public.calendar_events (user_id, title, kind, starts_on, ends_on) values (auth.uid(), 'Feito no LUME', 'appointment', '2026-12-20', '2026-12-20');
update public.calendar_events set external_event_id = 'g-1', external_synced_at = '2000-01-01' where title = 'Feito no LUME';
select pg_temp.check((select external_synced_at = updated_at from public.calendar_events where title = 'Feito no LUME'), 'marca de sincronização usa o relógio do banco');
do $$ begin
  insert into public.calendar_events (user_id, title, kind, starts_on, ends_on, source) values (auth.uid(), 'x', 'appointment', '2026-12-20', '2026-12-20', 'google');
  raise exception 'FALHOU: evento do Google sem id do Google';
exception when check_violation then raise notice 'ok: evento do Google sempre tem o id de lá';
end $$;
reset role;

-- Versão 2: orçamentos por categoria e contas fixas
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
set role authenticated;
insert into public.budgets (user_id, category, limit_cents) values (auth.uid(), 'Alimentação', 80000);
insert into public.recurring_transactions (user_id, description, amount_cents, type, category, day, starts_on) values (auth.uid(), 'Streaming', 3990, 'expense', 'Assinaturas', 10, '2026-12-01');
select pg_temp.check((select count(*) from public.budgets) = 1 and (select count(*) from public.recurring_transactions) = 1, 'C cria orçamento e conta fixa');
do $$ begin
  insert into public.budgets (user_id, category, limit_cents) values (auth.uid(), 'Lazer', 0);
  raise exception 'FALHOU: aceitou limite zero';
exception when check_violation then raise notice 'ok: orçamento sempre positivo';
end $$;
do $$ begin
  insert into public.recurring_transactions (user_id, description, amount_cents, type, category, day, starts_on) values (auth.uid(), 'x', 100, 'expense', 'Outros', 32, '2026-12-01');
  raise exception 'FALHOU: aceitou dia 32';
exception when check_violation then raise notice 'ok: dia da conta fixa entre 1 e 31';
end $$;
do $$ begin
  update public.recurring_transactions set generated_through = '2026-13' where description = 'Streaming';
  raise exception 'FALHOU: aceitou mês inválido';
exception when check_violation then raise notice 'ok: mês gerado no formato AAAA-MM';
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
select pg_temp.check((select count(*) from public.budgets) + (select count(*) from public.recurring_transactions) = 0, 'D não vê orçamentos nem contas fixas de C');
update public.budgets set limit_cents = 1;
delete from public.recurring_transactions;
do $$ begin
  insert into public.budgets (user_id, category, limit_cents) values ('00000000-0000-0000-0000-00000000000c', 'Lazer', 100);
  raise exception 'FALHOU: criou orçamento para outra pessoa';
exception when insufficient_privilege then raise notice 'ok: não cria orçamento para outra pessoa';
end $$;
reset role;
select pg_temp.check((select limit_cents from public.budgets where category = 'Alimentação') = 80000 and (select count(*) from public.recurring_transactions) = 1, 'D não alterou orçamento nem apagou conta fixa de C');

-- ── Versão 3: dívidas, foto do perfil e compartilhados ──
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000e1', 'eva@teste.local', '{"display_name":"Eva"}'),
  ('00000000-0000-0000-0000-0000000000f1', 'fabi@teste.local', '{"display_name":"Fabi"}'),
  ('00000000-0000-0000-0000-0000000000a9', 'gui@teste.local', '{"display_name":"Gui"}');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
set role authenticated;
insert into public.loans (user_id, direction, person, amount_cents, started_on, due_on)
values (auth.uid(), 'lent', 'Ana', 20000, current_date, current_date + 7);
select pg_temp.check((select amount_cents from public.loans) = 20000, 'E registra empréstimo em centavos');
insert into public.shopping_items (user_id, title, category, price_cents, plan) values (auth.uid(), 'Arroz', 'Mercado', 2500, 'payday');
select pg_temp.check((select count(*) from public.shopping_items) = 1, 'E anota item na lista de compras');
do $$ begin
  insert into public.shopping_items (user_id, title, plan) values (auth.uid(), 'Sem dia', 'date');
  raise exception 'FALHOU: aceitou compra "no dia" sem o dia';
exception when check_violation then raise notice 'ok: compra com dia precisa da data';
end $$;
do $$ begin
  insert into public.loans (user_id, direction, person, amount_cents, started_on) values (auth.uid(), 'lent', 'Ana', 0, current_date);
  raise exception 'FALHOU: aceitou empréstimo de 0';
exception when check_violation then raise notice 'ok: empréstimo precisa de valor';
end $$;
update public.profiles set avatar_url = 'data:image/jpeg;base64,AAAA' where id = auth.uid();
select pg_temp.check((select avatar_url from public.profiles) like 'data:image/jpeg%', 'E salva a foto do perfil');
do $$ begin
  update public.profiles set avatar_url = 'https://exemplo.com/x.png' where id = auth.uid();
  raise exception 'FALHOU: aceitou foto que não é JPEG embutido';
exception when check_violation then raise notice 'ok: foto só como JPEG pequeno';
end $$;

-- E cria uma lista compartilhada (o id vem do app) e já participa dela
insert into public.shared_spaces (id, owner_id, kind, name) values ('5aaaaaaa-0000-0000-0000-000000000001', auth.uid(), 'list', 'Mercado da casa');
select pg_temp.check((select count(*) from public.shared_members) = 1, 'quem cria o compartilhado já participa');
insert into public.shared_items (space_id, title) values ('5aaaaaaa-0000-0000-0000-000000000001', 'Arroz');
insert into public.shared_invites (space_id, email) values ('5aaaaaaa-0000-0000-0000-000000000001', 'gui@teste.local');
do $$ begin
  update public.shared_spaces set owner_id = '00000000-0000-0000-0000-0000000000f1';
  raise exception 'FALHOU: trocou o dono';
exception when insufficient_privilege then raise notice 'ok: ninguém troca o dono do compartilhado';
end $$;

-- F não participa: não vê nada nem grava
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.check((select count(*) from public.loans) = 0, 'F não vê empréstimos de E');
select pg_temp.check((select count(*) from public.shopping_items) = 0, 'F não vê a lista de compras de E');
select pg_temp.check((select count(*) from public.shared_spaces) + (select count(*) from public.shared_items) + (select count(*) from public.shared_invites) = 0, 'F não vê o compartilhado de E');
do $$ begin
  insert into public.shared_items (space_id, title) values ('5aaaaaaa-0000-0000-0000-000000000001', 'Invasão');
  raise exception 'FALHOU: F gravou sem participar';
exception when insufficient_privilege then raise notice 'ok: F não grava sem participar';
end $$;
do $$ begin
  insert into public.shared_members (space_id, user_id) values ('5aaaaaaa-0000-0000-0000-000000000001', auth.uid());
  raise exception 'FALHOU: F se colocou como participante';
exception when insufficient_privilege then raise notice 'ok: F não entra sem convite';
end $$;
select pg_temp.check((select shared_join('codigo-errado')) is null, 'código errado não entra');
select pg_temp.check((select count(*) from public.shared_my_invites()) = 0, 'F não vê convite que é de outra pessoa');

-- F entra pelo link (código) e passa a ver e editar
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
set role authenticated;
select pg_temp.check((select name from public.shared_preview((select invite_code from public.shared_spaces where id = '5aaaaaaa-0000-0000-0000-000000000001'))) is null, 'sem o código de verdade, F nem vê a prévia');
reset role;
select set_config('lume.code', (select invite_code from public.shared_spaces where id = '5aaaaaaa-0000-0000-0000-000000000001'), false);
set role authenticated;
select pg_temp.check((select name from public.shared_preview(current_setting('lume.code'))) = 'Mercado da casa', 'com o link, F vê a prévia do convite');
select pg_temp.check((select shared_join(current_setting('lume.code'))) = '5aaaaaaa-0000-0000-0000-000000000001', 'F entra pelo link');
update public.shared_items set done = true where title = 'Arroz';
select pg_temp.check((select done from public.shared_items where title = 'Arroz'), 'F marca item da lista compartilhada');
do $$ begin
  insert into public.shared_items (space_id, title, created_by) values ('5aaaaaaa-0000-0000-0000-000000000001', 'Falso', '00000000-0000-0000-0000-0000000000e1');
  raise exception 'FALHOU: F criou item em nome de E';
exception when insufficient_privilege then raise notice 'ok: item fica no nome de quem criou';
end $$;
select pg_temp.check((select display_name from public.shared_members where user_id = auth.uid()) = 'Fabi', 'participante aparece com o nome');
do $$ begin
  delete from public.shared_spaces;
  if exists (select 1 from public.shared_spaces) then raise notice 'ok: só o dono apaga o compartilhado'; else raise exception 'FALHOU: F apagou o compartilhado'; end if;
end $$;
delete from public.shared_members where user_id <> auth.uid();
select pg_temp.check((select count(*) from public.shared_members) = 2, 'F não remove outros participantes');

-- G aceita o convite por e-mail
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a9');
select pg_temp.check((select name from public.shared_my_invites()) = 'Mercado da casa', 'G vê o convite pelo e-mail');
select pg_temp.check((select shared_answer_invite((select invite_id from public.shared_my_invites()), true)) is not null, 'G aceita o convite');
select pg_temp.check((select count(*) from public.shared_items) = 1 and (select count(*) from public.shared_invites) = 0, 'G vê a lista e o convite some');

-- F sai; o dono não sai (apaga)
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
delete from public.shared_members where user_id = auth.uid();
select pg_temp.check((select count(*) from public.shared_spaces) = 0, 'F saiu e não vê mais');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
delete from public.shared_members where user_id = auth.uid();
select pg_temp.check((select count(*) from public.shared_members where user_id = auth.uid()) = 1, 'o dono não sai do próprio compartilhado');
delete from public.shared_spaces;
select pg_temp.check((select count(*) from public.shared_spaces) = 0, 'o dono apaga o compartilhado');
reset role;
select pg_temp.check((select count(*) from public.shared_items) = 0, 'apagar o compartilhado apaga os itens');

-- Varredura geral (vale para qualquer tabela nova): RLS ligado em todas as tabelas de
-- public, visitante sem login (anon) sem nenhum acesso e funções privilegiadas fechadas.
reset role;
select pg_temp.check(not exists (
  select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity
), 'todas as tabelas de public têm RLS ligado');
select pg_temp.check(not exists (
  select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm')
    and (has_table_privilege('anon', c.oid, 'SELECT') or has_table_privilege('anon', c.oid, 'INSERT')
      or has_table_privilege('anon', c.oid, 'UPDATE') or has_table_privilege('anon', c.oid, 'DELETE'))
), 'visitante sem login (anon) não lê nem grava nenhuma tabela');
select pg_temp.check(not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prosecdef and p.prorettype <> 'trigger'::regtype
    and (has_function_privilege('anon', p.oid, 'EXECUTE')
      or (has_function_privilege('authenticated', p.oid, 'EXECUTE')
        -- exceções conferidas: só as do Compartilhados, que checam auth.uid() (testadas acima)
        and p.proname not in ('is_space_member', 'shared_preview', 'shared_join', 'shared_my_invites', 'shared_answer_invite')))
), 'funções security definer: anon nunca; o app só chama as do Compartilhados');
select pg_temp.check(not exists (
  select 1 from pg_policies where schemaname = 'public' and ('anon' = any(roles))
), 'nenhuma política de acesso para anon');
