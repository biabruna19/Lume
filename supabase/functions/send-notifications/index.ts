// LUME · envio dos avisos por Web Push.
// Rodada a cada 5 minutos pelo agendador do banco (pg_cron + pg_net), com o
// cabeçalho `x-cron-secret`. Segredos (nunca no app nem no repositório):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:...), CRON_SECRET.
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já existem em toda Edge Function.
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

import { byUser, cleanupBefore, isGone, payloadFor, sameSecret, splitDue, type DueRow, type Subscription } from './plan.ts'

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
