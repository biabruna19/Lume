# 01 · Auditoria do projeto

_Data: 03/12/2026 · Etapa 1 — Auditoria e planejamento_

## Estado encontrado

| Item | Situação |
|---|---|
| Diretório de trabalho (`/home/user`) | **Vazio.** Nenhum arquivo, nenhum repositório git. |
| Repositórios vinculados à sessão | Nenhum (busca por "lume" sem resultados). |
| Código, dependências, banco, configurações | Inexistentes. |
| Identidade antiga (B&B) | Nenhum arquivo encontrado — nada a remover. |
| Referências recebidas | Especificação oficial (texto) + prancha visual do LUME (imagem). |

**Conclusão:** não há funcionalidades existentes a preservar. O projeto começa do zero.

## Decisões tomadas durante a auditoria

1. **Layout = prancha visual.** Por orientação explícita da responsável pelo produto,
   o layout segue a imagem de referência, não a seção 4 da especificação. Na prática:
   - Barra inferior: **Início · Planner · [+] · Agenda · Perfil** (como na prancha).
   - **Finanças** e **Metas** são acessadas pela tela inicial (cartão de saldo e atalhos
     Adicionar · Agenda · Metas · Relatórios), como na prancha. As rotas `/financas` e
     `/metas` existem e fazem parte do mesmo shell.
   - Telas, temas ("Nossos temas"), modo Escuro/Claro e logo seguem a prancha.
2. **Stack = especificação.** React + TypeScript + PWA + Tailwind no frontend; Node.js +
   Supabase no backend (ver `02-arquitetura.md`).
3. **Scaffold descartado.** Um esqueleto Expo/React Native foi criado no início da sessão,
   antes da especificação chegar. Foi removido por conflitar com a seção 2 (PWA, sem apps
   nativos). Não continha nada do usuário.

## Lacunas / pontos a confirmar

| # | Ponto | Proposta |
|---|---|---|
| 1 | O botão "Entrar" da prancha precisa de contas reais | Entra na Etapa 2 (Supabase Auth). |
| 2 | Sino de notificações nos cabeçalhos da prancha | Entra na Etapa 9; não foi colocado agora para não ter botão sem ação. |
| 3 | Provedor Open Finance (Pluggy x Belvo) | Avaliar na Etapa 11; exige contrato e credenciais de sandbox. |
| 4 | Provedor de IA do assistente | Proposta: Claude API via backend (Etapa 10). |
| 5 | Domínio, conta Vercel, projeto Supabase | Necessários a partir da Etapa 2. |
