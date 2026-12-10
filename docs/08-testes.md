# Testes do LUME

Como cada item do checklist de testes finais (seção 20 da especificação) é verificado.
Tudo roda no CI (`.github/workflows/ci.yml`) a cada envio para `main` e em cada pull request.

## Como rodar

Na pasta `apps/web`:

| Comando | O que faz |
|---|---|
| `npm run typecheck` | TypeScript em todo o app e nos testes E2E |
| `npm run lint` | oxlint |
| `npm test` | testes de unidade e de tela (Vitest + Testing Library) |
| `npm run build` | build de produção (o app inicial precisa ficar abaixo de 500 kB) |
| `npm run check:secrets` | procura segredos no `dist/` (depois do build) |
| `npm run e2e` | build + Playwright no Chromium (celular Pixel 7 e computador 1366×860) |

Na raiz: `npm run test:db` roda as migrations num PostgreSQL descartável e os testes de RLS
(precisa de `PGHOST`/`PGPORT`/`PGUSER`; no CI usa o serviço `postgres:16`).

Os testes E2E usam o **build de produção** sem servidor (modo deste aparelho). Os dados que eles
gravam são criados só dentro do navegador de teste (`e2e/helpers.ts`); nada disso vai para o app.
Todo teste E2E falha se aparecer erro de JavaScript ou erro no console.

## Checklist da seção 20

| Item | Onde é testado |
|---|---|
| **Cadastro e login** | E2E `cadastro local` (abertura → nome → tema → Início, persiste ao recarregar). Login, criar conta, recuperar senha e Google com o Supabase simulado: `app-cloud.test.tsx`. Contas reais dependem do Supabase configurado. Guia de primeiros passos: `app.test.tsx` (aparece e "Pular" grava) e E2E `cadastro local` (passos até "Fazer meu primeiro lançamento", não volta ao recarregar); axe em `telas.spec.ts`. |
| **Registro e edição de despesas** | E2E `comando rápido` (lança, edita valor e categoria); `app.test.tsx`; `finance.test.ts` |
| **Interpretação de comandos rápidos** | `parse-entry.test.ts` (dezenas de frases: valores, datas, parcelas, entradas, cartão); E2E `comando rápido` |
| **Categorização** | E2E `comando rápido` (corrigir a categoria ensina o LUME e a próxima sugestão já vem certa); `finance.test.ts` |
| **Relatórios mensais** | E2E `relatório mensal` (tela + download do CSV); `report.test.ts` (fechamento, comparação, extrato e CSV) |
| **Parcelamentos** | E2E `parcelamento` ("TV 1200 em 3x" → 3 parcelas em 3 meses, soma exata em centavos); `parse-entry.test.ts`, `accounts.test.ts` (fatura do cartão) |
| **Prevenção de duplicidade** | `ofx-import.test.tsx` (reimportar não duplica; sugere conciliar em vez de duplicar; a tela fica para a parte 2, o E2E confere o aviso); `banking.test.ts`; banco: `import_key` único por pessoa (`test:db`); sync: a mesma movimentação em dois aparelhos fica uma só |
| **Tarefas e compromissos** | E2E `tarefas e compromissos` (criar, concluir, aparecer no Início); `planner.test.ts`, `planner2.test.ts`, `agenda.test.ts` e `app.test.tsx` |
| **Notificações** | E2E `notificações` (sino com tarefa atrasada, preferências salvas após recarregar); `notifications.test.ts` (o que avisar e quando); Web Push real depende das chaves VAPID |
| **Versão 2** | E2E `versão 2` (orçamento com aviso, conta fixa que vira lançamento, painel anual, atalho `?novo=despesa`, conta fixa que entra sozinha na rotina); `auto-routine.test.ts`; `plans.test.ts` (limites, meses a lançar, id igual em qualquer aparelho, apagado não volta); `year-summary.test.ts`; `backup.test.ts`; banco: orçamentos e contas fixas só da própria pessoa |
| **Sincronização** | `sync-engine.test.ts` (fila offline, conflitos, exclusões, chaves de importação); E2E `persistência offline`; RLS no banco |
| **Temas** | E2E `tema` (Claro vale na hora e depois de recarregar); varredura de telas em **escuro e claro** |
| **Responsividade** | E2E `telas`: 19 rotas no celular e no computador sem rolagem lateral, mais todas as rotas em 360 px e 768 px |
| **Segurança** | ver abaixo |
| **Acessibilidade** | E2E `telas`: axe (WCAG 2.1 A/AA) com **zero violações** em 19 rotas + abertura, configuração e login, nos dois temas e nos dois tamanhos |

## Segurança

- **Banco (`test:db`, 119 verificações)**: cada pessoa só vê e altera o que é dela, em todas as
  tabelas; tabelas escritas só pelo servidor (bancos, avisos, cota do assistente) não aceitam
  gravação do app. Varredura geral que vale para qualquer tabela nova: **RLS ligado em todas as
  tabelas**, **visitante sem login sem nenhum acesso** (o teste simula as permissões padrão do
  Supabase, que liberam tudo para `anon` até a migration revogar) e **funções privilegiadas
  fechadas** para o app.
- **Segredos**: `check:secrets` falha o CI se o build tiver `service_role`, chave da Anthropic,
  segredos da Pluggy, chave privada ou qualquer JWT que não seja a chave pública `anon`. Os
  segredos ficam só nas Edge Functions (`07-contas-e-deploy.md`); `.env*` não vai para o Git.
- **Edge Functions**: `assistant` e `bank` exigem o login (o token é conferido no Supabase Auth) e
  usam o id da pessoa vindo do token, nunca do corpo do pedido; `send-notifications` só roda com o
  segredo do agendador.
- **Cabeçalhos (Vercel)**: `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`,
  `Permissions-Policy` e `Content-Security-Policy` com `frame-ancestors 'none'`, `base-uri 'self'`,
  `object-src 'none'` e `form-action 'self'`.
- **Dependências**: `npm audit --omit=dev` sem vulnerabilidades. Os 4 avisos moderados restantes
  são de ferramentas de build do PWA (workbox), que não vão para o navegador.

## O que não dá para testar aqui

Precisam das contas reais configuradas (passo a passo no `07`): login por e-mail e Google no
Supabase de verdade, sincronização entre dois aparelhos reais, Web Push no celular, respostas da
IA e a conexão com bancos pela Pluggy. A lógica de cada um tem testes com o serviço simulado.

## Versão 3

- `loans.test.ts` (pagamento parcial e quitação, valores inválidos, lembrete no sino e no celular,
  ida e volta do banco), `salary-plan.test.ts`, `shared.test.ts` (resumo do WhatsApp, link e
  convite guardado antes do login), `lock.test.tsx` (PIN guardado só como resumo, abre trancado e
  libera com o PIN certo).
- E2E `versão 3`: dívida com lembrete e WhatsApp, pagamento parcial, bloqueio com PIN depois de
  recarregar. Guia novo no E2E `cadastro local`. Telas novas na varredura de axe.
- Banco: empréstimo em centavos, foto só JPEG pequeno, compartilhados (quem não participa não vê
  nem grava, entra pelo link, aceita convite por e-mail, item no nome de quem criou, só o dono
  apaga, o dono não sai, apagar leva os itens). A varredura de funções `security definer` só libera
  as do Compartilhados para quem está logado.
- Face ID/digital real só no aparelho (o navegador de teste não tem leitor).
