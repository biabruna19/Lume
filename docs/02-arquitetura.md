# 02 · Arquitetura técnica

## Visão geral

```
            ┌──────────────── Navegador / PWA instalado ─────────────────┐
            │ React + TS + Tailwind (apps/web)                           │
            │  • UI, temas, rotas, gráficos (Recharts)                   │
            │  • Interpretador de lançamentos rápidos (packages/shared)  │
            │  • Cache offline (Service Worker) + fila local (IndexedDB) │
            └──────────────┬─────────────────────────┬───────────────────┘
                 Supabase Auth (JWT)        HTTPS REST /api/v1/*
                           │                         │
            ┌──────────────▼──────┐      ┌───────────▼─────────────────────┐
            │ Supabase            │◄─────┤ API Node.js + TS (apps/api)     │
            │ • Postgres + RLS    │      │ Hono, módulos por domínio:      │
            │ • Auth              │      │ finance · planner · agenda ·    │
            │ • Storage (PDFs)    │      │ goals · notifications ·         │
            │ • Cron (pg_cron)    │      │ assistant · banking             │
            └─────────────────────┘      │ Validação (zod) · regras        │
                                         │ Integrações: IA, Web Push,      │
                                         │ Pluggy/Belvo (sandbox)          │
                                         └─────────────────────────────────┘
```

| Camada | Escolha | Por quê |
|---|---|---|
| Build | **Vite 8** | Rápido, padrão para React SPA/PWA. |
| UI | **React 19 + TypeScript** | Pedido na especificação. |
| Estilo | **Tailwind CSS 4** + variáveis CSS | Temas trocados só mudando `data-accent`/`data-mode` no `<html>`: todo componente se atualiza sem re-render. |
| Rotas | **React Router 8** | Rotas aninhadas + guardas (onboarding/autenticação). |
| PWA | **vite-plugin-pwa** (Workbox) | Manifesto, ícones, service worker, aviso de nova versão. |
| Ícones | **lucide-react** | Ícones de linha consistentes, como na prancha. |
| Fontes | **Outfit** (títulos/marca) + **Inter** (texto), self-hosted | Sem requisição a terceiros; funcionam offline. |
| Testes | **Vitest + Testing Library** | Unitários e de integração de UI. |
| API (Etapa 2) | **Node.js + Hono** em função Node da Vercel | REST modular, leve e tipado; roda igual localmente. |
| Banco/Auth (Etapa 2) | **Supabase** (Postgres, Auth, RLS) | Pedido na especificação. |
| Gráficos (Etapa 5) | **Recharts** | Pedido na especificação. |
| Offline de dados (Etapa 4) | IndexedDB (fila de saída) | Lançar gasto sem internet e sincronizar depois. |

### Princípios

- **Validação no backend sempre.** O cliente valida para UX; a API valida de novo com os
  mesmos schemas zod (`packages/shared`).
- **Defesa em profundidade.** A API usa o JWT do usuário com o Supabase, então o **RLS vale
  também para a API**. A `service_role` só é usada em jobs de servidor (cron, webhooks).
- **Sem segredos no frontend.** Só a URL e a chave `anon` do Supabase, que são públicas.
  Chaves de IA, Web Push e Open Finance ficam em variáveis da API.
- **Dinheiro em centavos (`bigint`).** Nunca `float`.
- **Idempotência.** Toda escrita do cliente leva um `client_id` (UUID). Reenvios offline
  não duplicam nada.
- **Interpretação determinística primeiro.** "Mc Donalds - 80 reais" é resolvido por regras,
  offline e na hora. A IA só entra em frases ambíguas ou complexas.
- **IA sem acesso direto ao banco.** O assistente só chama ferramentas declaradas
  (ex.: `consultar_gastos_por_categoria`, `propor_tarefa`), com escopo do usuário. Ações de
  escrita precisam de confirmação.

## Estrutura de pastas

Legenda: ✅ existe · ⏳ etapa futura

```
lume/
├── package.json                  ✅ npm workspaces
├── docs/                         ✅ documentação (este diretório)
├── apps/
│   ├── web/                      ✅ PWA (React + Vite + Tailwind)
│   │   ├── public/               ✅ favicon.svg, ícones PWA
│   │   ├── scripts/              ✅ generate-icons.mjs, check-secrets.mjs (segredos no build)
│   │   ├── e2e/                  ✅ Playwright: fluxos, telas, acessibilidade (axe), responsividade
│   │   └── src/
│   │       ├── app/              ✅ router, guardas, aviso de atualização
│   │       ├── components/
│   │       │   ├── brand/        ✅ LumeMark, LumeWordmark, BrandBackdrop
│   │       │   ├── layout/       ✅ AppShell, BottomNav, QuickAddSheet
│   │       │   └── ui/           ✅ Button, Card, EmptyState, IconBadge, PageHeader
│   │       ├── features/         ✅ módulos de domínio (UI + hooks + serviços)
│   │       │   ├── preferences/  ✅ temas, modo, nome
│   │       │   ├── agenda/       ✅ calendário mensal
│   │       │   ├── auth/         ⏳ Etapa 2
│   │       │   ├── finance/      ⏳ Etapas 4–5
│   │       │   ├── planner/      ⏳ Etapa 6
│   │       │   ├── goals/        ✅ metas, projetos, aportes
│   │       │   ├── notifications/ ✅ central de avisos, preferências, agenda de envio, Web Push
│   │       │   ├── banking/      ✅ Open Finance (Pluggy), OFX, conciliação
│   │       │   └── assistant/    ✅ assistente: regras locais, ferramentas, cartões de confirmação, dicas
│   │       ├── lib/              ✅ utilitários puros (datas)
│   │       ├── pages/            ✅ uma página por rota
│   │       ├── styles/           ✅ design system (tokens CSS)
│   │       └── test/             ✅ setup de testes
│   └── api/                      ⏳ Etapa 2: Node.js + Hono
│       └── src/
│           ├── modules/<domínio>/ (routes · service · repository · schemas)
│           ├── integrations/     (ai · webpush · openfinance)
│           ├── middleware/       (auth JWT, erros, rate limit, logs sem PII)
│           └── config/           (env validado com zod)
├── packages/
│   └── shared/                   ⏳ Etapa 2: tipos, schemas zod, money, parser de lançamentos
└── supabase/                     ⏳ Etapa 2
    ├── migrations/               (SQL versionado + políticas RLS)
    ├── seed.sql                  (só categorias padrão, nada de dados fictícios)
    └── tests/                    (testes de RLS)
```

## Rotas do app web

| Rota | Tela | Acesso |
|---|---|---|
| `/bem-vindo` | Abertura (prancha, tela 1) | antes do onboarding |
| `/configurar` | Nome + tema + modo | antes do onboarding |
| `/` | Início (prancha, tela 2) | depois do onboarding |
| `/planner` | Planner | depois do onboarding |
| `/agenda` | Agenda (prancha, tela 3) | depois do onboarding |
| `/financas` | Finanças (prancha, tela 4) | depois do onboarding |
| `/metas` | Metas e projetos | depois do onboarding |
| `/assistente` | Assistente | depois do onboarding |
| `/financas/bancos` | Bancos e importação | depois do onboarding |
| `/financas/ano` | Painel anual | depois do onboarding |
| `/perfil` | Perfil, temas, modo | depois do onboarding |

Na Etapa 2, "depois do onboarding" passa a significar "com sessão autenticada".

## Notificações (Etapa 9)

Ainda não há servidor próprio (`apps/api`); os avisos funcionam assim:

1. **Sino**: o app calcula os avisos na hora, a partir dos dados do aparelho (`alerts.ts`).
2. **Agenda de envio**: com avisos no celular ativados, o app calcula os dos próximos 14 dias
   (`schedule.ts`) e sincroniza com a tabela `notifications` (cria, atualiza e apaga pela `key`).
3. **Envio**: o `pg_cron` do Supabase chama a Edge Function `supabase/functions/send-notifications`
   a cada 5 minutos; ela envia por Web Push (VAPID) e marca `sent_at`. As regras puras ficam em
   `plan.ts` e são testadas pelo Vitest do app.
4. **Aparelho**: `public/push-sw.js` (importado pelo service worker do PWA) mostra o aviso e abre
   a tela certa ao tocar.

## Assistente (Etapa 10)

A IA fica desligada no app até `VITE_ASSISTANT_AI=on` (`features/assistant/ai-flag.ts`); sem ela, a tela avisa que a conversa com IA chega depois e o modo local segue funcionando.

1. **Primeiro, regras locais** (`local-intents.ts`): frases comuns são respondidas no aparelho,
   sem rede. Ações viram cartões; só **Confirmar** grava (`actions.ts`, pelos mesmos stores das telas).
2. **Pedido aberto, com conta e consentimento**: o app chama a Edge Function
   `supabase/functions/assistant`, que confere o login, soma a cota (`assistant_take_quota`) e chama
   a API do Claude com o prompt e as **ferramentas declaradas** em `supabase/functions/_shared/assistant-tools.ts`
   (o mesmo arquivo é importado pelo app, então os dois lados nunca divergem).
3. **Ferramentas rodam no app** (`run-tool.ts`), só sobre os dados da própria pessoa; o resultado
   volta para a função. Ferramentas de ação nunca gravam: devolvem um cartão para confirmar.
4. A chave `ANTHROPIC_API_KEY` existe só nos segredos do Supabase. A IA nunca vê credenciais e não
   faz consultas livres ao banco.

## Integração bancária (Etapa 11)

1. **Conectar**: o app pede à Edge Function `supabase/functions/bank` um token do widget
   (com o id da pessoa) e abre o **Pluggy Connect**. A senha vai direto para a Pluggy/banco.
2. **Registrar e buscar**: a função confere que a conexão é da pessoa (`clientUserId`), busca
   contas e movimentações na API da Pluggy e grava em `bank_*` (a conversão fica em
   `supabase/functions/_shared/pluggy-map.ts`, testada pelo Vitest do app).
3. **Revisar**: o app lê `bank_*` (RLS) ou um arquivo OFX (`ofx.ts`, só no aparelho) e monta a
   revisão (`reconcile.ts`). Só o toque da pessoa grava, pelos stores normais.
4. Segredos `PLUGGY_CLIENT_ID`/`PLUGGY_CLIENT_SECRET` só nos segredos do Supabase. Somente leitura.

## Testes finais (Etapa 12)

- **Unidade e tela** (Vitest): regras de dinheiro, datas, interpretação de frases, relatórios,
  sincronização, conciliação, assistente.
- **E2E** (Playwright + axe, `apps/web/e2e`): build de produção servido por `vite preview`, nos
  perfis celular (Pixel 7) e computador. Cobre os fluxos do checklist, todas as rotas nos dois
  temas sem rolagem lateral e sem violações WCAG 2.1 AA, e larguras de 360 px e 768 px.
- **Banco** (`supabase/tests`): migrations + RLS, com as permissões padrão do Supabase simuladas.
- **CI**: jobs `web` (tipos, lint, testes, build, segredos), `e2e` e `database`.
- Mapa completo do checklist em `08-testes.md`.

## Versão 2

- **Orçamentos** (`features/finance/plans-store.ts`) e **contas fixas**
  (`features/finance/recurring-store.ts`, baixado à parte para o app abrir rápido) usam a mesma
  coleção local das metas e sincronizam em `features/sync/plans-sync.ts` (exclusões primeiro).
  As contas fixas criam os lançamentos que venceram ao abrir o app, ao voltar para ele e depois de
  cada sincronização. Tela: `features/finance/plans-section.tsx`. Avisos de orçamento no sino
  (`features/notifications/alerts.ts`).
- **Painel anual**: `features/report/year-summary.ts` (cálculo) e `pages/year-page.tsx`.
- **Exportar dados**: `features/backup/export-data.ts` junta todas as chaves `lume.*` do aparelho.
- **Excluir conta**: Edge Function `delete-account` + `features/auth/delete-account.tsx`.
- **Atalhos do app**: `shortcuts` no manifesto (`vite.config.ts`); `/?novo=despesa|entrada` abre o
  lançamento.

## Guia de primeiros passos

`features/welcome/`: guia em 6 passos, aberto ao concluir o onboarding (`lume.tour.v1` = `pending`) e reabrível no Perfil. "Pular" ou fechar grava `done`.

## Parte 2: bancos

Conexão com o banco e extrato OFX ficam desligados até `VITE_OPEN_FINANCE=on` (`features/banking/bank-flag.ts`). Desligados, `/financas/bancos` mostra só o aviso.

## Rotina automática

`features/planner/auto-routine.ts` junta à tela Rotinas (em "Hoje" e "Outros dias") a partir dos compromissos com repetição, das contas fixas e das tarefas que repetem. Nada é copiado: editar o original muda a rotina.

## Versão 3

- **Abertura**: `lib/supabase.ts` (`storedSession`) e `auth-context.tsx` abrem com o login salvo;
  animação em `index.html` (`#lume-splash`), removida em `main.tsx`.
- **Guia**: `features/welcome/first-steps-tour.tsx` acha os elementos `[data-tour]` (barra de baixo,
  lateral, sino, Início) e desenha o destaque e a caixa ao lado.
- **Bloqueio**: `features/lock/lock-store.ts` (configuração, no app inicial), `lock-crypto.ts`
  (PBKDF2 e WebAuthn) e `lock-screen.tsx`, baixados à parte; `LockGate` em `main.tsx`.
- **Dívidas**: `features/finance/loans-store.ts` + `loan-math.ts`, sincroniza em `plans-sync.ts`;
  avisos em `alerts.ts`/`schedule.ts`; tela `pages/loans-page.tsx`.
- **Plano do salário**: `features/finance/salary-plan.ts` (cálculo) e `salary-plan-card.tsx`.
- **Foto**: `features/preferences/avatar.ts` (recorte e redução), em `Preferences.avatar`.
- **Compartilhados**: `features/shared/shared-api.ts` (Supabase direto, sem fila offline),
  `use-shared.ts`, páginas `shared-page.tsx`, `shared-space-page.tsx` e `invite-page.tsx`
  (`/convite/:código`; aberto sem login, volta depois de entrar). WhatsApp: `lib/share.ts`.
- **Tarefa e compromisso na ação rápida** são baixados quando escolhidos (app inicial < 500 kB).
