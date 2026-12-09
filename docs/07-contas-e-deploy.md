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
4. **Publicar a função** (Supabase CLI, na raiz do repositório):
   `supabase functions deploy send-notifications --no-verify-jwt`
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
3. **Publicar a função** (Supabase CLI, na raiz do repositório):
   `supabase functions deploy assistant`
   (sem `--no-verify-jwt`: ela só aceita pessoas com login).
4. **Testar**: com conta, abra Assistente → **Usar IA** e pergunte algo aberto, como
   "Me ajude a montar um plano para pagar minhas contas". O aviso explica que os dados consultados
   vão para a Anthropic; dá para desligar ali mesmo.

## 6. Bancos (Open Finance pela Pluggy)

Sem isto, a tela Bancos funciona com o **extrato em arquivo (OFX)**; só a conexão direta fica desligada.

1. **Conta na Pluggy**: crie em [pluggy.ai](https://pluggy.ai) e, no painel (Dashboard), uma
   aplicação. Copie o **Client ID** e o **Client Secret**. Eles vão **só** para o Supabase.
2. **Origem do widget**: no painel da Pluggy, libere o endereço do LUME publicado (ex.:
   `https://seu-lume.vercel.app`) se a Pluggy pedir; sem isso o widget recusa abrir.
3. **Supabase → Edge Functions → Secrets** (ou `supabase secrets set`):
   - `PLUGGY_CLIENT_ID` e `PLUGGY_CLIENT_SECRET`
   - `PLUGGY_INCLUDE_SANDBOX` = `true` enquanto estiver testando (mostra os bancos de teste da
     Pluggy no widget; use as credenciais de teste que a Pluggy indica). Tire para usar bancos reais.
4. **Publicar a função** (na raiz do repositório): `supabase functions deploy bank`
   (sem `--no-verify-jwt`: só aceita pessoas com login).
5. **Testar**: com conta, Finanças → **Bancos e importação** → **Conectar banco** → escolha o banco
   de teste → confira contas, saldos e a revisão das movimentações. **Revogar acesso** remove tudo.


## 7. Google Agenda (mão dupla)

Sem isto, a Agenda funciona normalmente; o cartão "Google Agenda" explica que ainda não foi ativado.
Pode usar o **mesmo projeto e o mesmo ID do cliente OAuth** do login com o Google (seção 1).

1. **Google Cloud Console → APIs e serviços → Biblioteca**: procure **Google Calendar API** e
   clique em **Ativar**.
2. **Tela de permissão OAuth → Escopos** (ou "Acesso a dados"): adicione
   `https://www.googleapis.com/auth/calendar.events`. Enquanto o app estiver em **Teste**, só
   entram os e-mails cadastrados em **Usuários de teste** (coloque o seu). Para abrir a todos, o
   Google pede verificação do app, porque esse escopo é sensível.
3. **Credenciais → seu ID do cliente OAuth → URIs de redirecionamento autorizados**: adicione
   `https://SEU-PROJETO.supabase.co/functions/v1/google-calendar` e salve.
4. **Supabase → Edge Functions → Secrets** (ou `supabase secrets set`):
   - `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` (os mesmos do login com Google)
   - `LUME_APP_URL` = endereço do app (ex.: `https://lume-planner.vercel.app`, sem barra no fim)
5. **Banco**: rode no SQL Editor a migração `supabase/migrations/20261208000000_google_agenda.sql`.
6. **Publicar a função**: `supabase functions deploy google-calendar --no-verify-jwt`
   (o retorno do Google chega sem login; as ações conferem o login dentro da função).
7. **Testar**: com conta, Agenda → **Google Agenda** → **Conectar Google Agenda** → autorize →
   você volta para a Agenda e os eventos do Google aparecem. Crie um compromisso no LUME e toque
   em **Sincronizar agora**: ele aparece no Google.

Como funciona: a função guarda a autorização do Google só no servidor (tabela
`google_calendar_links`, que o app não lê). A cada sincronização, o que mudou no Google entra no
LUME e o que mudou no LUME (criado, editado ou excluído) vai para o Google; se mudou dos dois lados,
vale a mudança mais recente. A Agenda sincroniza sozinha ao abrir (se passou mais de 10 minutos).
**Desconectar** revoga a autorização e tira do LUME os eventos que vieram do Google.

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
