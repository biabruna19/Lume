# 05 · Plano de execução

Ordem da especificação (seção 20). Um módulo só está **pronto** quando funciona de ponta a
ponta, com testes, e não apenas com a tela.

| Etapa | Entrega | Critério de pronto | Status |
|---|---|---|---|
| **1. Fundação e identidade visual** | PWA (manifesto, ícones, offline do shell), design system com 7 temas × claro/escuro, marca LUME, navegação da prancha, onboarding local, telas-base com estados vazios honestos, calendário mensal | build, lint, testes e verificação visual em celular e desktop | ✅ concluída |
| **2. Autenticação e banco** | Supabase (migrations + RLS + categorias padrão), cadastro/login/recuperação, "Entrar" na abertura, preferências sincronizadas em `user_preferences`, `apps/api` (Hono) com middleware de JWT, `packages/shared` | testes de RLS (usuário A não lê dados do B), login e logout E2E | 🟡 código pronto; falta ligar Supabase/Vercel ([guia](07-contas-e-deploy.md)) |
| **3. Dashboard** | Início com dados reais: saldo, entradas/saídas do mês, próximas contas e compromissos, prioridades, alertas | valores conferidos contra o banco em testes | ⏳ |
| **4. Lançamento financeiro rápido** | Campo "Mc Donalds - 80 reais" no Início e em Finanças; parser determinístico; contas e cartões; parcelas; desfazer e editar; fila offline; aprender com correções | todos os exemplos da especificação cobertos por testes; sem duplicidade com reenvio offline | ✅ pronto no código (interpretador, parcelas, editar/desfazer, aprendizado, contas e cartões, fila offline); falta testar com o Supabase ligado |
| **5. Relatórios mensais** | Fechamento automático (fatura inteligente), extrato com filtros, gráficos Recharts, comparativos, PDF/CSV, dicas de economia baseadas em dados reais | totais batem com o extrato; transferências fora de receita/despesa | ✅ pronto no código: fechamento, extrato, CSV/PDF, faturas por ciclo, pagamento de fatura, transferências e histórico mensal no banco. Conciliação com bancos: ✅ na Etapa 11. Dicas de economia: ✅ na Etapa 10. Gráficos feitos em SVG/CSS, sem Recharts (evita dependência) |
| **6. Planner** | Tarefas, subtarefas, listas, prioridades, recorrência, checklists de hoje/semana/mês, hábitos, rotinas, notas | CRUD completo + recorrência testada | ✅ pronto no código: tarefas (subtarefas, listas, prioridades, horários, observações, repetição, reagendar, arrastar para reordenar), visões dia/semana/mês, hábitos (frequência, meta, sequência, histórico), rotinas, notas, produtividade e sincronização. Lembretes: ✅ Etapa 9 |
| **7. Agenda** | Eventos, visões dia/semana/mês, view unificada (contas, tarefas, metas) | nada duplicado entre módulos | ✅ |
| **8. Metas e projetos** | Metas com aportes, simulação de economia, projetos com tarefas | simulações testadas | ✅ |
| **9. Notificações** | Web Push (VAPID), preferências de antecedência, resumo semanal, fechamento mensal | push recebido no Android e no iOS instalado | ✅ no código: central de avisos (sino), preferências de antecedência e frequência, agenda de envio, Edge Function com Web Push, resumo semanal e fechamento mensal. **Falta conferir o push em Android e iPhone** depois da configuração no servidor |
| **10. Assistente inteligente** | Chat com ferramentas controladas, confirmação de ações, interface preparada para voz | ferramentas com escopo por usuário; nenhuma escrita sem confirmação | ✅ no código: tela do assistente, modo local sem IA para os exemplos da especificação, cartões de confirmação, voz (ditado e "Ouvir"), dicas de economia e IA (Claude) por Edge Function com ferramentas declaradas e limite diário. **Falta ligar a IA no servidor** (chave nos segredos do Supabase) |
| **11. Integração bancária** | Pluggy/Belvo em sandbox, consentimento e revogação, importação e conciliação | importação repetida não duplica | ✅ no código: Open Finance pela Pluggy (widget oficial, consentimento, revogação, contas, saldos e movimentações, somente leitura), extrato OFX sem provedor, conciliação com lançamentos manuais e chave única por movimentação. **Falta ligar a Pluggy no servidor** e testar no sandbox |
| **12. Testes finais** | E2E (Playwright), segurança, responsividade, acessibilidade | checklist da seção 20 (Etapa 3) | ✅ |

## Versão 2

| Entrega | Status |
|---|---|
| Temas Cereja, Turquesa e Grafite & Dourado; cores de sucesso, atenção e informação | ✅ |
| Orçamento do mês por categoria, com avisos | ✅ |
| Contas fixas e assinaturas automáticas | ✅ |
| Painel anual | ✅ |
| Exportar meus dados; excluir conta | ✅ no código; **falta publicar `delete-account`** |
| Atalhos do app (o modo foco saiu em 10/12) | ✅ |
| Anexos (foto do comprovante), compartilhar com outra pessoa | ⏳ versão 3 |
| Google Agenda | ❌ retirado do app (09/12/2026) |
