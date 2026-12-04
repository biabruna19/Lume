# 07 · Ligar as contas (Supabase) e publicar (Vercel)

O código da Etapa 2 já está pronto. Sem estas configurações o LUME continua funcionando,
mas **só neste aparelho**. Depois delas: cadastro, login, recuperação de senha e dados
sincronizados entre aparelhos.

> ⚠️ O repositório é **público**. Nunca coloque chaves no código nem no chat.
> A chave `anon` é pública por natureza (vai para o navegador; quem protege os dados são as
> regras de RLS do banco). A chave **`service_role`** é secreta e **não é usada no app**.

## 1. Supabase (banco e contas)

1. Crie um projeto em [supabase.com](https://supabase.com) (região **São Paulo**).
2. **SQL Editor → New query**: cole o conteúdo de cada arquivo de
   [`supabase/migrations`](../supabase/migrations), **um de cada vez e na ordem do nome**
   (`20261203000000_fundacao.sql`, `20261203010000_lancamento_rapido.sql`,
   `20261203020000_contas_e_cartoes.sql`, `20261203030000_pagamentos_e_transferencias.sql`,
   `20261204000000_planner_tarefas.sql`, `20261204010000_habitos_rotinas_notas.sql`,
   `20261204020000_agenda.sql` e `20261204030000_metas_projetos.sql`), clicando em
   **Run** a cada um. Isso cria as tabelas, as categorias padrão e as regras de segurança.
   (Quem usa a Supabase CLI pode rodar `supabase db push`.)
3. **Authentication → URL Configuration**:
   - *Site URL*: o endereço do app na Vercel (ex.: `https://lume.vercel.app`).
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

## 2. Vercel (publicação)

1. Em [vercel.com](https://vercel.com), **Add New → Project** e importe o repositório `lume`.
2. **Root Directory**: `apps/web`. O resto é detectado (Vite).
3. **Environment Variables** (Production e Preview):
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_ANON_KEY` = chave anon public
4. **Deploy**. Depois, volte ao passo 1.3 do Supabase com o endereço final.

## 3. Rodando no computador (opcional)

Crie `apps/web/.env.local` (ele não vai para o Git) a partir de `apps/web/.env.example`.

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
