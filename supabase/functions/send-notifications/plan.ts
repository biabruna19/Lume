/**
 * Regras puras do envio (sem rede): o que sai agora, o que perdeu a hora e o que
 * vai em cada aviso. Testadas pelo vitest do app (apps/web).
 */
export type DueRow = { id: string; user_id: string; key: string; title: string; body: string; url: string; scheduled_for: string }
export type Subscription = { id: string; user_id: string; endpoint: string; p256dh: string; auth: string }

/** Um aviso atrasado mais que isso (servidor parado, app sem abrir) não é enviado: só marcado. */
export const MAX_LATE_MS = 2 * 60 * 60 * 1000
/** Avisos já enviados ficam este tempo (evita reenvio da mesma chave) e depois são apagados. */
export const KEEP_SENT_DAYS = 30

export function splitDue(rows: DueRow[], now: Date) {
  const send: DueRow[] = []
  const stale: DueRow[] = []
  for (const r of rows) {
    const at = Date.parse(r.scheduled_for)
    if (Number.isNaN(at) || at > now.getTime()) continue
    if (now.getTime() - at > MAX_LATE_MS) stale.push(r)
    else send.push(r)
  }
  return { send, stale }
}

export function byUser<T extends { user_id: string }>(list: T[]) {
  const out = new Map<string, T[]>()
  for (const x of list) out.set(x.user_id, [...(out.get(x.user_id) ?? []), x])
  return out
}

/** O que o service worker (push-sw.js) recebe. Só caminhos internos do app. */
export function payloadFor(r: Pick<DueRow, 'key' | 'title' | 'body' | 'url'>) {
  const url = r.url.startsWith('/') && !r.url.startsWith('//') ? r.url : '/'
  return JSON.stringify({ title: r.title.slice(0, 120), body: r.body.slice(0, 300), url, tag: r.key.slice(0, 64) })
}

/** O serviço de push disse que este aparelho não existe mais. */
export const isGone = (status: number | undefined) => status === 404 || status === 410

/** Compara o segredo do agendador sem vazar o tamanho do acerto pelo tempo. */
export function sameSecret(given: string | null, expected: string | undefined) {
  if (!given || !expected) return false
  const a = new TextEncoder().encode(given)
  const b = new TextEncoder().encode(expected)
  let diff = a.length ^ b.length
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0)
  return diff === 0
}

export const cleanupBefore = (now: Date) => new Date(now.getTime() - KEEP_SENT_DAYS * 86_400_000).toISOString()
