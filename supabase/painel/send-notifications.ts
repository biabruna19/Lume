// ARQUIVO ÚNICO PARA COLAR NO PAINEL DO SUPABASE (Edge Functions → Via Editor).
// Gerado de supabase/functions/send-notifications/index.ts + plan.ts. Não edite aqui.

// LUME · envio dos avisos por Web Push.
// Rodada a cada 5 minutos pelo agendador do banco (pg_cron + pg_net), com o
// cabeçalho `x-cron-secret`. Segredos (nunca no app nem no repositório):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:...), CRON_SECRET.
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já existem em toda Edge Function.
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

// ── regras de envio (de plan.ts) ──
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
// ── fim de plan.ts ──


const env = (k: string) => Deno.env.get(k) ?? ''

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('método não permitido', { status: 405 })
  if (!sameSecret(req.headers.get('x-cron-secret'), Deno.env.get('CRON_SECRET'))) return new Response('não autorizado', { status: 401 })
  if (!env('VAPID_PRIVATE_KEY') || !env('VAPID_PUBLIC_KEY') || !env('VAPID_SUBJECT')) return new Response('VAPID não configurado', { status: 500 })

  webpush.setVapidDetails(env('VAPID_SUBJECT'), env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'))
  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } })
  const now = new Date()

  const { data: due, error } = await db
    .from('notifications')
    .select('id, user_id, key, title, body, url, scheduled_for')
    .is('sent_at', null)
    .lte('scheduled_for', now.toISOString())
    .order('scheduled_for')
    .limit(500)
  if (error) return new Response(error.message, { status: 500 })

  const { send, stale } = splitDue((due ?? []) as DueRow[], now)
  const users = [...byUser(send).keys()]
  const { data: subs } = users.length
    ? await db.from('push_subscriptions').select('id, user_id, endpoint, p256dh, auth').in('user_id', users).is('revoked_at', null)
    : { data: [] }
  const subsByUser = byUser((subs ?? []) as Subscription[])

  let delivered = 0
  const gone = new Set<string>()
  for (const row of send) {
    for (const s of subsByUser.get(row.user_id) ?? []) {
      if (gone.has(s.id)) continue
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payloadFor(row), { TTL: 3600, urgency: 'normal' })
        delivered++
      } catch (e) {
        if (isGone((e as { statusCode?: number }).statusCode)) gone.add(s.id)
      }
    }
  }

  // marca tudo o que passou por aqui (enviado ou atrasado demais): não sai de novo
  const done = [...send, ...stale].map((r) => r.id)
  if (done.length) await db.from('notifications').update({ sent_at: now.toISOString() }).in('id', done)
  if (gone.size) await db.from('push_subscriptions').update({ revoked_at: now.toISOString() }).in('id', [...gone])
  await db.from('notifications').delete().not('sent_at', 'is', null).lt('sent_at', cleanupBefore(now))

  return Response.json({ sent: send.length, delivered, skipped: stale.length, revoked: gone.size })
})
