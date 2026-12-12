# 07 · Ligar as contas (Supabase) e publicar (Vercel)

O código da Etapa 2 já está pronto. Sem estas configurações o LUME continua funcionando,
mas **só neste aparelho**. Depois delas: cadastro, login, recuperação de senha e dados
sincronizados entre aparelhos.

> ⚠️ O repositório é **público**. Nunca coloque chaves no código nem no chat.
> A chave `anon` é pública por natureza (vai para o navegador; quem protege os dados são as
> regras de RLS do banco). A chave **`service_role`** é secreta e **não é usada no app**.

## 1. Supabase (banco e contas)

Endereço do app: **https://lume-planner.vercel.app** (o antigo `lume-lovat-five.vercel.app` agora
redireciona para ele). Ele é o que vai em **Site URL**, **Redirect URLs** e `LUME_APP_URL`.

1. Crie um projeto em [supabase.com](https://supabase.com) (região **São Paulo**).
2. **SQL Editor → New query**: cole o conteúdo de cada arquivo de
   [`supabase/migrations`](../supabase/migrations), **um de cada vez e na ordem do nome**
   (`20261203000000_fundacao.sql`, `20261203010000_lancamento_rapido.sql`,
   `20261203020000_contas_e_cartoes.sql`, `20261203030000_pagamentos_e_transferencias.sql`,
   `20261204000000_planner_tarefas.sql`, `20261204010000_habitos_rotinas_notas.sql`,
   `20261204020000_agenda.sql`, `20261204030000_metas_projetos.sql`,
   `20261205000000_notificacoes.sql`, `20261206000000_assistente.sql` e
   `20261207000000_integracao_bancaria.sql`), clicando em
   **Run** a cada um. Isso cria as tabelas, as categorias padrão e as regras de segurança.
   (Quem usa a Supabase CLI pode rodar `supabase db push`.)
3. **Authentication → URL Configuration**:
   - *Site URL*: o endereço do app na Vercel (`https://lume-planner.vercel.app`).
   - *Redirect URLs*: adicione `https://SEU-ENDEREÇO/**` e `http://localhost:5173/**`.
4. **Authentication → Providers → Email**: deixe ativo. "Confirm email" ligado é o mais seguro
   (a pessoa confirma o e-mail antes de entrar).
5. **Project Settings → API**: copie **Project URL** e a chave **anon public**.

### Entrar com o Google (opcional, quando quiser ativar)

O botão **Continuar com o Google** já está nas telas de Entrar e Criar conta. Enquanto o Google
não estiver ativado, ele só avisa que ainda não está disponível (não abre página de erro).
Para ativar:
1. No [Google Cloud Console](https://console.cloud.google.com): **APIs e serviços → Credenciais →
   Criar credenciais → ID do cliente OAuth** (tipo "Aplicativo da Web"). Em *URIs de
   redirecionamento autorizados*, cole a *Callback URL* que o Supabase mostra no passo 2.
2. No Supabase: **Authentication → Providers → Google**: ative e cole o *Client ID* e o
   *Client Secret*. (O segredo fica só no Supabase, nunca no app.)

### E-mails com a cara do LUME (sem falar do Supabase)

Os links dos e-mails apontam para o próprio app: `/confirmar?token_hash=…&type=…`. O app confirma
o código com o Supabase e leva a pessoa para o Início (ou para "Nova senha").
1. **SMTP próprio** (Authentication → Emails → SMTP Settings): remetente "LUME" (Gmail do LUME
   agora; Resend quando houver domínio próprio).
2. **Templates** (Authentication → Emails → Templates), com o link:
   - *Confirm signup*: `{{ .SiteURL }}/confirmar?token_hash={{ .TokenHash }}&type=email`
   - *Reset Password*: `{{ .SiteURL }}/confirmar?token_hash={{ .TokenHash }}&type=recovery`
   - *Change Email Address*: `{{ .SiteURL }}/confirmar?token_hash={{ .TokenHash }}&type=email_change`
3. **Site URL** precisa ser `https://lume-planner.vercel.app`.

## 2. Vercel (publicação)

1. Em [vercel.com](https://vercel.com), **Add New → Project** e importe o repositório `lume`.
2. **Root Directory**: `apps/web`. O resto é detectado (Vite).
3. **Environment Variables** (Production e Preview):
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_ANON_KEY` = chave anon public
4. **Deploy**. Depois, volte ao passo 1.3 do Supabase com o endereço final.

## 3. Rodando no computador (opcional)

Crie `apps/web/.env.local` (ele não vai para o Git) a partir de `apps/web/.env.example`.

Testes: `npm test`, `npm run e2e` (em `apps/web`) e `npm run test:db` (na raiz). Detalhes e o
checklist completo em `08-testes.md`.

## 4. Avisos no celular (Web Push)

Sem isto, o sino do app funciona normalmente; só não chegam avisos com o app fechado.

1. **Chaves VAPID** (no seu computador, uma vez): `npx web-push generate-vapid-keys`.
   Guarde as duas. A **pública** vai para o app; a **privada** só para o Supabase.
2. **Vercel → Environment Variables**: `VITE_VAPID_PUBLIC_KEY` = chave pública. Publique de novo.
3. **Supabase → Edge Functions → Secrets** (ou `supabase secrets set`):
   - `VAPID_PUBLIC_KEY` = chave pública
   - `VAPID_PRIVATE_KEY` = chave privada
   - `VAPID_SUBJECT` = `mailto:` + um e-mail de contato seu
   - `CRON_SECRET` = uma senha longa e aleatória (ex.: `openssl rand -hex 32`)
4. **Publicar a função**: pelo painel (Edge Functions → Deploy a new function → Via Editor, nome
   `send-notifications`, colando `supabase/painel/send-notifications.ts`, com **Verify JWT desligado**)
   ou pela Supabase CLI: `supabase functions deploy send-notifications --no-verify-jwt`
   (ela não usa login de usuário: só aceita chamadas com o `CRON_SECRET`).
5. **Agendador**: em **Database → Extensions**, ative `pg_cron` e `pg_net`. Depois, no
   **SQL Editor**, rode (troque `SEU-PROJETO` e `SEU_CRON_SECRET`; este SQL não vai para o Git):
   ```sql
   select cron.schedule('lume-send-notifications', '*/5 * * * *', $$
     select net.http_post(
       url := 'https://SEU-PROJETO.supabase.co/functions/v1/send-notifications',
       headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'SEU_CRON_SECRET'),
       body := '{}'::jsonb
     );
   $$);
   ```
6. **Testar**: no celular, abra o LUME publicado (no iPhone, **instalado** na tela de início),
   Perfil → Notificações → **Ativar neste aparelho** → **Testar aqui**. Para um aviso real pelo
   servidor, crie um compromisso para daqui a 40 minutos (aviso padrão: 30 min antes).

## 5. Assistente com IA

Sem isto, o assistente funciona no modo local (frases do dia a dia); só os pedidos abertos ficam sem IA.

1. **Chave da API do Claude**: em [platform.claude.com](https://platform.claude.com), crie uma
   chave em **API Keys**. Ela vai **só** para o Supabase, nunca para o app, a Vercel ou o Git.
2. **Supabase → Edge Functions → Secrets** (ou `supabase secrets set`):
   - `ANTHROPIC_API_KEY` = a chave
   - `ASSISTANT_DAILY_LIMIT` = pedidos por pessoa por dia (opcional; padrão 60)
3. **Publicar a função**: pelo painel (Edge Functions → Deploy a new function → Via Editor, nome
   `assistant`, colando `supabase/painel/assistant.ts`) ou pela Supabase CLI:
   `supabase functions deploy assistant`
   (sem `--no-verify-jwt`: ela só aceita pessoas com login).
4. **Testar**: com conta, abra Assistente → **Usar IA** e pergunte algo aberto, como
   "Me ajude a montar um plano para pagar minhas contas". O aviso explica que os dados consultados
   vão para a Anthropic; dá para desligar ali mesmo.
5. **Ligar no app**: hoje a IA está desligada no app (a tela diz que chega numa próxima versão).
   Na Vercel → Settings → Environment Variables, crie `VITE_ASSISTANT_AI` = `on` e publique de novo.

## 6. Bancos (Open Finance pela Pluggy)

**Fica para a parte 2** (junto com a IA). Hoje a tela Bancos só avisa que a conexão com o banco e a
importação de extrato chegam depois. Para ligar, siga os passos abaixo e o passo 6.

1. **Conta na Pluggy**: crie em [pluggy.ai](https://pluggy.ai) e, no painel (Dashboard), uma
   aplicação. Copie o **Client ID** e o **Client Secret**. Eles vão **só** para o Supabase.
2. **Origem do widget**: no painel da Pluggy, libere o endereço do LUME publicado (ex.:
   `https://lume-planner.vercel.app`) se a Pluggy pedir; sem isso o widget recusa abrir.
3. **Supabase → Edge Functions → Secrets** (ou `supabase secrets set`):
   - `PLUGGY_CLIENT_ID` e `PLUGGY_CLIENT_SECRET`
   - `PLUGGY_INCLUDE_SANDBOX` = `true` enquanto estiver testando (mostra os bancos de teste da
     Pluggy no widget; use as credenciais de teste que a Pluggy indica). Tire para usar bancos reais.
4. **Publicar a função**: pelo painel (Edge Functions → Deploy a new function → Via Editor, nome
   `bank`, colando `supabase/painel/bank.ts`, com **Verify JWT ligado**) ou pela Supabase CLI:
   `supabase functions deploy bank` (sem `--no-verify-jwt`: só aceita pessoas com login).
5. **Testar** (depois do passo 6): com conta, Finanças → **Bancos e importação** → **Conectar banco** → escolha o banco
   de teste → confira contas, saldos e a revisão das movimentações. **Revogar acesso** remove tudo.
6. **Ligar no app**: na Vercel → Settings → Environment Variables, crie `VITE_OPEN_FINANCE` = `on`
   (tipo Configuração) e publique de novo. Isso mostra a conexão com o banco e o extrato OFX.


## 7. Google Agenda

Retirado do app a pedido (09/12/2026). Nada a configurar.

## 8. Versão 2 (orçamentos, contas fixas, temas novos e excluir conta)

1. **Banco**: rode no SQL Editor a migração `supabase/migrations/20261209000000_versao2.sql`.
   Ela cria `budgets` e `recurring_transactions` (com RLS) e adiciona os temas novos.
2. **Excluir conta**: publique a função com `supabase functions deploy delete-account`
   (aqui **sem** `--no-verify-jwt`: só quem está logado chama). Ela usa os segredos que o
   Supabase já tem; se a Pluggy estiver configurada, também apaga as conexões de banco lá.
3. **Testar**: Perfil → Sua conta → **Excluir conta** com uma conta de teste.

## Como funciona

| Situação | O que acontece |
|---|---|
| Sem variáveis do Supabase | App local, como na Etapa 1. "Entrar" explica que as contas ainda não estão ligadas. |
| Com variáveis, sem login | Abertura → **Começar** cria a conta, **Entrar** faz login. As áreas do app pedem login. |
| Login | Preferências (tema, modo, nome) vêm da conta. Lançamentos feitos neste aparelho antes do login sobem para a conta, sem duplicar. |
| Sem internet | Lançamentos ficam na fila do aparelho e sobem quando a conexão volta. |
| Sair | Os dados da conta são apagados deste aparelho (bom para aparelho compartilhado). |

Formas de entrar: **e-mail e senha** e **Google**
(depois de ativado, ver acima).
Recuperar senha: link por e-mail que abre a tela **Nova senha**.

## 9. Versão 3 (dívidas, foto do perfil e compartilhados)

1. **Banco**: no Supabase, abra **SQL Editor**, cole o conteúdo de
   `supabase/migrations/20261210000000_versao3.sql` e clique em **Run**.
2. Nada muda na Vercel: não há variáveis novas.
3. **Testar**: Finanças → Dívidas e empréstimos; Perfil → foto; Perfil → Compartilhados (crie uma
   lista e mande o convite para outra conta de teste).
4. Bloqueio do app e plano do salário não usam o banco.

## 10. Lista de compras

1. **Banco**: no Supabase, abra **SQL Editor**, cole `supabase/migrations/20261211000000_compras.sql`
   e clique em **Run**. Sem ela, a lista funciona só no aparelho.
2. Nada muda na Vercel.
3. **Testar**: Organizar → Compras; adicione itens escolhendo o dia no calendário (ou sem dia).
