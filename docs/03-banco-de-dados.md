# 03 · Modelo de dados (Supabase / PostgreSQL)

_Etapa 2: a fundação (`profiles`, `user_preferences`, `categories`, `accounts`, `transactions`)
está em [`supabase/migrations`](../supabase/migrations) (mais parcelas e `category_rules` na Etapa 4) e é testada com
`npm run test:db` (RLS: a pessoa A não lê nem altera dados da B). As demais tabelas entram nas
etapas de cada módulo._

## Convenções

- `id uuid primary key default gen_random_uuid()` em todas as tabelas.
- **Toda tabela de dados pessoais tem `user_id uuid not null references auth.users on delete cascade`**,
  índice em `user_id` e RLS ligado com a política padrão:
  `using (user_id = auth.uid()) with check (user_id = auth.uid())`.
- `created_at`, `updated_at timestamptz` (trigger) e `deleted_at timestamptz` (exclusão
  lógica, para sincronizar entre dispositivos e poder desfazer).
- **Dinheiro:** `*_cents bigint` + `currency char(3) default 'BRL'`. Nunca `float`/`real`.
- **Datas:** instantes em `timestamptz`. Datas "de calendário" (dia da compra, vencimento) em
  `date`. O fuso do usuário fica em `user_preferences.timezone` (ex.: `America/Sao_Paulo`)
  e é usado para "hoje", fechamento do mês e lembretes.
- **Recorrência:** `recurrence_rule text` no formato RRULE (RFC 5545), compatível com Google
  Calendar.
- **Idempotência:** `client_id uuid` com `unique (user_id, client_id)` nas tabelas que recebem
  escrita offline.
- **Histórico:** tabela `audit_log` preenchida por trigger nas tabelas financeiras e de tarefas.

## Entidades e relacionamentos

```
auth.users 1─1 profiles
           1─1 user_preferences
           1─* bank_connections 1─* accounts 1─* transactions
           1─* accounts ─────────────1─* cards (cartão pertence a uma conta pagadora)
           1─* cards 1─* card_statements 1─* transactions
           1─* categories (padrão do sistema: user_id null, só leitura)
           1─* transactions *─1 categories
                            ─1 installment_plans 1─* transactions (cada parcela)
                            ─1 transfer pair (transfer_group_id)
           1─* bills (contas a pagar) ─0..1 transactions (pagamento)
           1─* budgets *─1 categories
           1─* monthly_reports
           1─* task_lists 1─* tasks 1─* task_subtasks
           1─* projects 1─* tasks
           1─* goals 1─* goal_contributions ; goals 1─* tasks ; goals ─0..1 projects
           1─* habits 1─* habit_logs ; routines 1─* routine_items
           1─* calendar_events
           1─* reminders (polimórfico: entity_type + entity_id)
           1─* notes
           1─* notifications ; 1─* push_subscriptions
           1─* assistant_conversations 1─* assistant_messages
```

## Tabelas

### Conta e preferências

| Tabela | Campos principais |
|---|---|
| `profiles` | `id = auth.users.id`, `display_name`, `avatar_url` |
| `user_preferences` | `user_id` (PK), `accent` (enum dos 7 temas), `color_mode` (`dark`/`light`/`system`), `timezone`, `currency`, `week_starts_on`, `insights_enabled bool`, `notification_settings jsonb` |

> Os usuários ficam em `auth.users` (Supabase Auth). Não existe tabela `users` própria, para não
> duplicar credenciais.

### Finanças

| Tabela | Campos principais |
|---|---|
| `bank_connections` | `provider` (`pluggy`/`belvo`), `provider_item_id`, `institution_name`, `status`, `consent_expires_at`, `last_synced_at`, `revoked_at`. **Sem senhas.** |
| `accounts` | `name`, `kind` (`checking`,`savings`,`wallet`,`cash`,`investment`), `opening_balance_cents`, `bank_connection_id?`, `external_id?`, `archived_at` |
| `cards` | `account_id` (conta que paga a fatura), `name`, `brand`, `last4`, `limit_cents`, `closing_day`, `due_day`, `bank_connection_id?`, `external_id?` |
| `card_statements` ➕ | `card_id`, `period_start`, `period_end`, `closing_date`, `due_date`, `total_cents`, `paid_at?`. Fatura pelo ciclo de faturamento. |
| `categories` | `user_id?` (null = padrão do sistema), `name`, `icon`, `color`, `kind` (`expense`/`income`), `parent_id?` |
| `category_rules` ➕ | `user_id`, `pattern` (estabelecimento normalizado), `category_id`, `hits`. Guarda as correções do usuário para melhorar a classificação. |
| `transactions` | ver abaixo |
| `installment_plans` ⚠️ | `description`, `total_cents`, `installments_count`, `first_due_on`, `card_id?`. Gera N `transactions` com `installment_number`. A tabela `installments` da especificação vira estas parcelas. |
| `bills` | `description`, `amount_cents`, `due_on`, `recurrence_rule?`, `category_id`, `paid_transaction_id?`, `status` |
| `budgets` | `category_id?` (null = geral), `period` (`month`), `limit_cents`, `starts_on` |
| `monthly_reports` | `month date` (1º dia), `snapshot jsonb` (totais, por categoria/estabelecimento/meio, comparativos), `generated_at`, `version`. **Único por (`user_id`, `month`).** |

**`transactions`**

| Campo | Tipo | Observação |
|---|---|---|
| `type` | enum | `expense`, `income`, `transfer`, `payment` (fatura), `refund` |
| `amount_cents` | bigint | sempre positivo; o sinal vem do `type` |
| `description`, `merchant_raw`, `merchant_normalized` | text | |
| `category_id` | uuid? | |
| `account_id` / `card_id` | uuid? | exatamente um preenchido (check) |
| `card_statement_id` | uuid? | fatura a que pertence |
| `purchase_on` | date | **data da compra** |
| `posted_at` | timestamptz? | **processamento bancário** |
| `due_on` | date? | **vencimento** (parcelas/contas) |
| `paid_at` | timestamptz? | **pagamento** |
| `installment_plan_id`, `installment_number` | | |
| `transfer_group_id` | uuid? | liga as duas pernas de uma transferência |
| `source` | enum | `manual`, `quick_entry`, `assistant`, `import` |
| `raw_input` | text? | frase original ("Mc Donalds - 80 reais") |
| `external_id`, `bank_connection_id` | | id do provedor |
| `matched_transaction_id` | uuid? | conciliação manual ↔ importada |
| `dedupe_hash` | text | hash(conta/cartão, data, valor, estabelecimento normalizado) |
| `client_id` | uuid | idempotência offline |

> ✅ **Integração bancária (Etapa 11):** os dados vindos do banco ficam em tabelas próprias,
> gravadas só pelo servidor (Edge Function `bank`); o app só lê e escolhe o vínculo:
>
> | Tabela | Campos principais |
> |---|---|
> | `bank_connections` | `provider` (`pluggy`), `provider_item_id` (único), `institution`, `institution_logo`, `status` (`active`/`updating`/`needs_action`/`error`), `consent_at`, `last_synced_at`. **Sem senhas.** Revogar apaga a linha (contas e movimentações vão junto). |
> | `bank_accounts` ➕ | `connection_id`, `provider_account_id`, `kind` (`checking`/`savings`/`credit_card`), `name`, `number_hint` (4 últimos), `balance_cents`, `credit_limit_cents`, `available_limit_cents`, `close_on`, `due_on`, `linked_method_id` (conta/cartão do LUME; a única coluna que o app altera) |
> | `bank_transactions` ➕ | `account_id`, `provider_transaction_id` (único por conta), `direction`, `amount_cents`, `description`, `purchase_on` (compra), `posted_on` (processamento bancário), `status` (`posted`/`pending`), parcelas |
>
> Em vez de `accounts.bank_connection_id`, `external_id`, `matched_transaction_id` e `dedupe_hash`,
> o lançamento ganhou `import_key` (chave da movimentação: `pluggy:<id>` ou `ofx:<banco>:<conta>:<FITID>`),
> **única por pessoa** entre os lançamentos não excluídos. Conciliar = o lançamento manual recebe a
> chave; importar = lançamento novo com a chave e `source = import`. O arquivo OFX não vai para o banco.

**Prevenção de duplicidade**
1. `unique (user_id, client_id)`: o mesmo lançamento reenviado offline não duplica.
2. `unique (bank_connection_id, external_id)`: a mesma transação importada duas vezes não duplica.
3. **Conciliação:** ao importar, procura lançamento manual com o mesmo valor, a mesma conta
   ou cartão, data ±3 dias e estabelecimento parecido. Se achar, liga os dois por
   `matched_transaction_id` e o relatório conta **um só**. Na dúvida, pergunta ao usuário.
4. **Transferências** (`type = transfer`) não entram em receita nem em despesa.
5. Pagamento de fatura (`payment`) não é despesa: as compras do cartão já foram contadas.

### Planner, agenda e metas

| Tabela | Campos principais |
|---|---|
| `task_lists` | `name`, `color`, `icon`, `position` |
| `tasks` | `list_id?`, `project_id?`, `goal_id?`, `title`, `notes`, `priority` (0–3), `due_on?`, `due_at?`, `recurrence_rule?`, `status`, `completed_at?`, `position`, `client_id` |
| `task_subtasks` | `task_id`, `title`, `done`, `position` |
| `habits` | `name`, `icon`, `frequency` (RRULE), `target_per_period`, `unit?` (ex.: copos), `reminder_time?`, `archived_at` |
| `habit_logs` | `habit_id`, `log_date`, `value`. `unique (habit_id, log_date)` |
| `routines` + `routine_items` ➕ | rotina com horário e tarefas associadas |
| `calendar_events` | `title`, `kind` (`appointment`,`meeting`,`trip`,`medical`,`important_date`,`other`), `starts_at`, `ends_at`, `all_day`, `location`, `recurrence_rule?`, `source` (`lume`/`google`), `external_event_id?`, `external_updated_at?`, `external_synced_at?` (Google Agenda) |
| `reminders` | `entity_type`, `entity_id`, `remind_at`, `channel`, `sent_at?` |
| `goals` | `name`, `description`, `kind` (`financial`/`personal`), `target_cents?`, `target_on?`, `status`, `project_id?` |
| `goal_contributions` ➕ | `goal_id`, `amount_cents`, `contributed_on`, `transaction_id?` |
| `projects` | `name`, `description`, `budget_cents?`, `starts_on?`, `ends_on?`, `status` |
| `notes` | `title?`, `body`, `pinned`, `linked_entity_type?`, `linked_entity_id?` |

**Agenda sem duplicar cadastros:** tarefas com horário, faturas de cartão e metas com prazo **não**
são copiadas para `calendar_events`. A união é feita no app (`features/agenda/agenda-items.ts`),
que junta `calendar_events`, `tasks` (com `due_on` + `due_time`) e as faturas calculadas pelo
ciclo de cada cartão (`cards` + `transactions`), além dos prazos de `goals` e das datas de `projects`.
*Implementado (Etapa 7):* `calendar_events` usa `starts_on`/`start_time`/`ends_on`/`end_time`
(datas e horários locais, como `tasks`) em vez de `starts_at`/`ends_at`; contas a pagar avulsas
são compromissos do tipo `bill` com `amount_cents` e `done_dates` (ocorrências pagas);
`source` + `external_calendar_id` + `external_event_id` preparam a integração com o Google Calendar.

### Notificações, assistente e auditoria

> ✅ **Notificações (Etapa 9):** `notifications` é a agenda de envio montada pelo app (próximos
> 14 dias). Em vez de `entity_type/entity_id`, a `key` identifica o aviso (ex.: conta X, 1 dia
> antes), o que impede duplicar e reenviar; `url` é a tela que o aviso abre. Sem `read_at`: o
> "visto" do sino fica no aparelho. O app pode inserir/alterar só as colunas do aviso (nunca
> `sent_at`, que é do servidor). As preferências ficam em `notification_settings` (e não em
> `user_preferences.notification_settings`) para serem gravadas sem disputar com o tema.

> ✅ **Assistente (Etapa 10):** as conversas **ficam só no aparelho** (não há `assistant_conversations`
> nem `assistant_messages`): assim o histórico com dados financeiros não fica guardado no servidor,
> e a confirmação das ações acontece na tela, antes de gravar pelas tabelas normais. No banco há só
> `assistant_usage`, o contador diário que limita os pedidos à IA (dia no fuso de São Paulo).


| Tabela | Campos principais |
|---|---|
| `notifications` | `key` (única por pessoa), `kind`, `title`, `body`, `url`, `scheduled_for`, `sent_at?` |
| `notification_settings` ➕ | `user_id` (PK), `settings jsonb` (antecedência e frequência), `updated_at` |
| `push_subscriptions` ➕ | `endpoint`, `p256dh`, `auth`, `user_agent`, `revoked_at` |
| `assistant_usage` ➕ | `user_id`, `day`, `requests` (PK `user_id` + `day`). Pessoa só lê a própria linha; quem soma é `assistant_take_quota`, executável só pelo servidor (`service_role`). |
| `audit_log` ➕ | `table_name`, `row_id`, `action`, `old jsonb`, `new jsonb`, `changed_at`. Usuário só lê o próprio. |

➕ = tabelas além da lista da especificação, necessárias para requisitos que ela mesma descreve
(fatura por ciclo, aprender com correções, aportes em metas, Web Push, confirmação de ações
do assistente, histórico de alterações).

> ⚠️ **Parcelas (Etapa 4):** por enquanto cada parcela é um lançamento com
> `installment_group_id`, `installment_number` e `installment_count`. A tabela
> `installment_plans` só será criada se os cartões/faturas (próxima rodada) precisarem dela.

> ✅ **Cartões (Etapa 4, 2ª parte):** `cards` criada com `account_id` (conta que paga),
> `limit_cents`, `closing_day`, `due_day`. `transactions.card_id` + check "conta OU cartão".
> A fatura de cada compra é calculada no app (`card-cycle.ts`): compras no dia do fechamento
> ou depois vão para a fatura seguinte. `card_statements` e o pagamento de fatura entram na
> Etapa 5.

> ✅ **Pagamentos e transferências (Etapa 5, 2ª parte):** em vez de `card_statements`,
> `transactions` ganhou `to_account_id` (transferência), `to_card_id` + `statement_month`
> (pagamento de fatura: qual cartão e qual fatura, pelo mês do fechamento) e um check por
> tipo. As faturas continuam calculadas no app a partir das compras e pagamentos, então
> nunca ficam fora de sincronia. `monthly_reports` guarda o retrato de cada mês fechado
> (`snapshot` jsonb, sem a lista de lançamentos), um por pessoa e mês.

> ✅ **Planner (Etapa 6, 1ª parte):** `task_lists` e `tasks` como no desenho, com duas
> diferenças: subtarefas ficam dentro da tarefa (`subtasks` jsonb, até 50), porque são
> sempre lidas e salvas juntas; e o prazo é `due_on` (date) + `due_time` (time), sem fuso,
> já que "sexta às 15h" vale em qualquer lugar. `next_task_id` liga uma tarefa recorrente
> concluída à próxima ocorrência. `project_id`/`goal_id` entram com Metas e projetos (Etapa 8).

> ✅ **Metas e projetos (Etapa 8):** em vez de `status`, `goals` e `projects` têm `completed_at`
> e `archived_at` (pausado), como hábitos e rotinas. `goals.kind` = `financial` (exige
> `target_cents`; progresso pelos aportes) ou `personal` (progresso por `steps` jsonb + tarefas;
> `budget_cents` opcional). Ganharam `icon`, `color`, `steps` e `notes`. `goal_contributions`
> aceita valor negativo (retirada), só em meta financeira (gatilho), sem `transaction_id` por
> enquanto. `projects` ganhou `color` e `notes`. `tasks.project_id`/`goal_id` com gatilho de
> "mesma pessoa", como `list_id`.

> ✅ **Hábitos, rotinas e notas (Etapa 6, 2ª parte):** `habits` guarda a frequência como texto
> curto (`daily`, `days:1,3,5`, `weekly:3`) em vez de RRULE, porque "3 vezes por semana em
> qualquer dia" não cabe em RRULE. `habit_logs` e `routine_logs` têm chave (item, dia) e
> nunca são apagados, só zerados: dois aparelhos não brigam por exclusão. Os passos da
> rotina ficam em `routines.steps` (jsonb), sem a tabela `routine_items`. `notes` como no desenho.

## Google Agenda (migração `20261208000000_google_agenda.sql`)

> O Google Agenda foi retirado do app. A migração continua no histórico (é inofensiva), mas não
> precisa ser rodada e nada no app usa `google_calendar_links`.

- `google_calendar_links` (uma linha por pessoa): e-mail e agenda do Google, **token de renovação**
  (só o servidor lê: RLS ligado, sem política, `revoke` para `anon` e `authenticated`), fuso,
  `state` da autorização em andamento (anti-CSRF, vale 15 min), status e última sincronização.
- `calendar_events`:
  - `source` diz onde o evento nasceu;
  - `external_event_id` liga ao Google e vale também para eventos criados no LUME e já enviados
    (único por pessoa);
  - `external_updated_at` é o "updated" do Google na última sincronização;
  - `external_synced_at` é o instante em que os dois lados ficaram iguais. O gatilho
    `calendar_events_sync_mark` grava o relógio do banco, o mesmo do `updated_at`, então
    `updated_at` maior quer dizer que mudou no LUME.


## Versão 2 (migração `20261209000000_versao2.sql`)

- `accent_theme` ganha `cereja`, `turquesa` e `grafiteDourado`.
- `budgets`: limite mensal por categoria (`limit_cents` bigint, positivo). Sem índice único por
  categoria, de propósito: dois aparelhos sem conexão podem criar o mesmo limite, e o app usa o
  mais recente sem travar a sincronização. Exclusão lógica (`deleted_at`).
- `recurring_transactions`: contas fixas e assinaturas (descrição, `amount_cents`, `type`
  expense/income, categoria, conta ou cartão, `day` 1–31, início e fim). `generated_through`
  (AAAA-MM) é o último mês já lançado. O lançamento de cada mês tem um id derivado da conta fixa
  e do mês, então dois aparelhos não o duplicam (`transactions` é única por `client_id`).
- As duas tabelas: RLS "dados próprios", nada para `anon`, `on delete cascade` com `auth.users`.
- **Excluir conta**: a função `delete-account` apaga o usuário em `auth.users`; todas as tabelas
  vão junto pelo `on delete cascade`.

## Versão 3 (migração `20261210000000_versao3.sql`)

- `loans`: dívidas e empréstimos (`direction` lent/borrowed, pessoa, `amount_cents` bigint,
  `started_on`, `due_on`, `payments` jsonb com até 200 pagamentos parciais, `settled_at`). RLS
  "dados próprios", exclusão lógica, sincroniza como as contas fixas.
- `profiles.avatar_url`: a foto, só como `data:image/jpeg;base64,…` de até 200 mil caracteres.
- **Compartilhados** (só no servidor, sem cópia no aparelho):
  - `shared_spaces` (tipo list/goal/agenda, nome, meta em centavos e prazo, `invite_code`
    aleatório); `shared_members` (quem participa); `shared_invites` (e-mail convidado);
    `shared_items` (título, feito, valor, dia e horário, `created_by`).
  - Quem participa vê e altera os itens; só o dono renomeia, troca a meta ou apaga; o dono não
    sai (apaga). Ninguém se coloca como participante: só pelas funções abaixo.
  - Funções `security definer` que o app chama (cada uma confere `auth.uid()`):
    `shared_preview(code)`, `shared_join(code)`, `shared_my_invites()`,
    `shared_answer_invite(invite, ok)`; `is_space_member` serve às políticas.
  - Limites: 30 compartilhados por dono, 20 participantes e 1000 itens por compartilhado.
  - Convite por e-mail não revela se o e-mail tem conta: o convite só aparece para quem entrar
    com aquele e-mail.

## Lista de compras (migração `20261211000000_compras.sql`)

- `shopping_items`: título (1–120), tipo (`category`, padrão Mercado), valor opcional em centavos,
  `plan` (`none` | `date` | `payday`), `planned_on` (obrigatório quando `plan = 'date'`), `bought_at`,
  exclusão suave (`deleted_at`). RLS "dados próprios"; sem acesso para `anon`.
