# Funções para colar no painel do Supabase

O editor do painel (Edge Functions → Deploy a new function → Via Editor) aceita um arquivo só.
Funções de um arquivo só (como `delete-account`) podem ser coladas direto de `functions/`.
Se uma função passar a usar código de `functions/_shared`, junte tudo num arquivo único aqui.

- `assistant.ts`: gerado de `functions/assistant/index.ts` + `functions/_shared/assistant-tools.ts`
  (o `import` de `../_shared/assistant-tools.ts` trocado pelo conteúdo do arquivo). Gere de novo ao mudar algum dos dois.
- `send-notifications.ts`: gerado de `functions/send-notifications/index.ts` + `plan.ts`. Ao publicar
  pelo painel, **desligue** "Verify JWT" (a função só aceita chamadas com o `CRON_SECRET`).
- `bank.ts`: gerado de `functions/bank/index.ts` + `functions/_shared/pluggy-map.ts`. Publicar com
  "Verify JWT" **ligado** (só aceita pessoas com login).
