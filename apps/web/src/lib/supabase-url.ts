/**
 * Endereço base do projeto. Aceita também o que o painel do Supabase mostra como
 * "Data API URL" (`…/rest/v1/`), espaços e barra no fim: tudo vira `https://xxxx.supabase.co`.
 */
export function supabaseBaseUrl(raw: string | undefined): string | undefined {
  const url = raw?.trim().replace(/\/+$/, '').replace(/\/(rest|auth)\/v1$/, '').replace(/\/+$/, '')
  return url || undefined
}
