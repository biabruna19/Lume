# Funções para colar no painel do Supabase

O editor do painel (Edge Functions → Deploy a new function → Via Editor) aceita um arquivo só.
Aqui ficam as funções que usam código compartilhado já juntas num arquivo único.

- `google-calendar.ts`: gerado de `functions/google-calendar/index.ts` + `functions/_shared/gcal-map.ts`.
  Ao mudar algum dos dois, gere de novo (mesmo conteúdo, com o `import` de `../_shared/gcal-map.ts`
  trocado pelo conteúdo do arquivo).

Funções de um arquivo só (`delete-account`) podem ser coladas direto de `functions/`.
