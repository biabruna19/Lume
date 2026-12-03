# 04 · Riscos técnicos e dependências

| # | Risco | Impacto | Mitigação |
|---|---|---|---|
| 1 | **Push no iOS** só funciona com o PWA instalado na tela inicial (iOS 16.4+) e sem sincronização em segundo plano | Alertas podem não chegar no iPhone | Orientar a instalação; lembretes também dentro do app e no resumo do dia; e-mail como canal opcional. |
| 2 | **Open Finance** (Pluggy/Belvo) exige contrato, aprovação e credenciais; cobertura varia por banco | Etapa 11 pode atrasar | Interface `BankingProvider` + adaptador de sandbox claramente identificado; o app inteiro funciona sem banco conectado. |
| 3 | **Duplicidade** entre lançamento manual e importado | Relatório errado | Regras de conciliação + chaves únicas (ver `03-banco-de-dados.md`) + testes dedicados. |
| 4 | **Conflitos de sincronização** offline (dois dispositivos) | Perda ou duplicação de dados | `client_id` idempotente, `updated_at` com "última escrita vence" por campo simples, exclusão lógica, fila com tentativas e aviso de falha. |
| 5 | **Interpretação de linguagem natural** ("Notebook 3x de 200", "ontem") | Lançamento errado | Parser determinístico com bateria de testes; confirmação discreta com **Desfazer**; IA só em casos ambíguos. |
| 6 | **Custo e privacidade da IA** (LGPD) | Custo variável; dados financeiros saindo para um terceiro | Enviar só agregados necessários; ferramentas com escopo; limite de uso por usuário; opção de desligar. |
| 7 | **Fuso horário** (fechamento do mês, "hoje") | Gastos no mês errado | `timezone` por usuário; datas de calendário em `date`; testes com horários na virada do dia. |
| 8 | **Plano gratuito do Supabase** pausa projetos inativos e tem limites | Indisponibilidade | Plano pago em produção ou ping de atividade; backups (PITR no plano pago, ou `pg_dump` agendado). |
| 9 | **Dependências muito novas** (TypeScript 7, Vite 8, React Router 8) | Incompatibilidades pontuais | Versões travadas no lockfile; CI com build + testes. |
| 10 | **Exportação de PDF** do relatório | Layout diferente entre navegadores | Gerar PDF no servidor a partir do mesmo snapshot; CSV gerado no cliente. |
| 11 | **Rede deste ambiente de desenvolvimento** bloqueia alguns hosts | Algumas ferramentas não rodam aqui | Usado o npm registry; o resto é validado localmente ou no CI. |

## Dependências externas por etapa

| Etapa | Serviço | O que será necessário |
|---|---|---|
| 2 | Supabase | Projeto + `SUPABASE_URL`, `SUPABASE_ANON_KEY` (frontend), `SUPABASE_SERVICE_ROLE_KEY` (só servidor) |
| 2 | Vercel | Projeto ligado ao repositório |
| 9 | Web Push | Par de chaves VAPID (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`) |
| 10 | IA | `ANTHROPIC_API_KEY` (servidor) |
| 11 | Pluggy ou Belvo | Credenciais de sandbox (`*_CLIENT_ID`, `*_CLIENT_SECRET`) |
