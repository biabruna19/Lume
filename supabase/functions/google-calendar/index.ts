// LUME · Google Agenda, mão dupla.
//
// - "Conectar" leva a pessoa à tela de autorização do Google (OAuth 2.0, permissão só
//   para eventos da agenda: calendar.events). O Google volta para ESTA função (GET com
//   ?code&state); ela troca o código pelo token de renovação, guarda em
//   `google_calendar_links` (só o servidor lê) e devolve a pessoa para a Agenda do app.
// - "Sincronizar": o que mudou no Google entra em `calendar_events`; o que mudou no LUME
//   (criado, editado, excluído) vai para o Google. Mudou nos dois: vale o mais recente.
// - "Desconectar" revoga a autorização no Google e tira do LUME os eventos que vieram de lá.
//
// Endpoints do Google (documentação oficial do OAuth 2.0 e da Calendar API v3):
//   https://accounts.google.com/o/oauth2/v2/auth · https://oauth2.googleapis.com/token
//   https://oauth2.googleapis.com/revoke · https://www.googleapis.com/calendar/v3/...
//
// Segredos (nunca no app nem no repositório): GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET e
// LUME_APP_URL (endereço do app, para voltar depois da autorização).
// Publicar com `--no-verify-jwt`: o retorno do Google chega sem login; as ações (POST)
// conferem o login aqui dentro.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'

import { changedInLume, fromGoogle, resolve, toGoogle, type EventRow, type GoogleEvent } from '../_shared/gcal-map.ts'

const env = (k: string) => Deno.env.get(k) ?? ''
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors })
const fail = (code: string, status: number) => reply({ error: code }, status)

const SCOPE = 'https://www.googleapis.com/auth/calendar.events'
const CAL = 'https://www.googleapis.com/calendar/v3'
const redirectUri = () => `${env('SUPABASE_URL')}/functions/v1/google-calendar`
const enc = encodeURIComponent

type Link = {
  user_id: string
  google_email: string | null
  calendar_id: string
  refresh_token: string | null
  time_zone: string
  status: 'pending' | 'active' | 'needs_action'
  last_synced_at: string | null
}

class GoogleError extends Error {
  status: number
  constructor(status: number, detail = '') {
    super(`google ${status} ${detail}`)
    this.status = status
  }
}

function validZone(tz: unknown): tz is string {
  if (typeof tz !== 'string' || tz.length > 64) return false
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

async function tokenRequest(params: Record<string, string>) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: env('GOOGLE_CLIENT_ID'), client_secret: env('GOOGLE_CLIENT_SECRET'), ...params }),
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new GoogleError(res.status, typeof body?.error === 'string' ? body.error : '')
  return body as { access_token?: string; refresh_token?: string }
}

async function google<T>(token: string, method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${CAL}/${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  if (!res.ok) throw new GoogleError(res.status)
  return (res.status === 204 ? null : await res.json()) as T
}

const EVENT_COLUMNS = 'id, kind, title, starts_on, start_time, ends_on, end_time, location, notes, recurrence_rule, source, external_event_id, external_updated_at, external_synced_at, updated_at, deleted_at'
// valor qualquer: o banco troca por now() (gatilho calendar_events_sync_mark)
const MARK = () => new Date().toISOString()

async function sync(admin: SupabaseClient, link: Link, timeZone: string) {
  const startedAt = new Date()
  let access: string
  try {
    access = (await tokenRequest({ grant_type: 'refresh_token', refresh_token: link.refresh_token ?? '' })).access_token ?? ''
  } catch (e) {
    // autorização revogada ou expirada: a pessoa precisa conectar de novo
    if (e instanceof GoogleError && (e.status === 400 || e.status === 401)) {
      await admin.from('google_calendar_links').update({ status: 'needs_action' }).eq('user_id', link.user_id)
      throw new GoogleError(401, 'needs_action')
    }
    throw e
  }
  const cal = enc(link.calendar_id)

  // todas as linhas da pessoa que já têm par no Google (inclusive as excluídas no LUME)
  const all: EventRow[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from('calendar_events').select(EVENT_COLUMNS).eq('user_id', link.user_id).order('id').range(from, from + 999)
    if (error) throw new Error('db')
    all.push(...((data ?? []) as EventRow[]))
    if (!data || data.length < 1000) break
  }
  const byGoogleId = new Map(all.filter((r) => r.external_event_id).map((r) => [r.external_event_id!, r]))
  const touched = new Set<string>()
  let pulled = 0
  let pushed = 0
  let removed = 0

  // 1) Google → LUME: na primeira vez, de 30 dias atrás até 1 ano à frente; depois, o que mudou
  const base = link.last_synced_at
    ? `updatedMin=${enc(new Date(Date.parse(link.last_synced_at) - 5 * 60_000).toISOString())}&showDeleted=true`
    : `timeMin=${enc(new Date(Date.now() - 30 * 86_400_000).toISOString())}&timeMax=${enc(new Date(Date.now() + 365 * 86_400_000).toISOString())}`
  let pageToken = ''
  for (let page = 0; page < 20; page++) {
    const res = await google<{ items?: GoogleEvent[]; nextPageToken?: string }>(access, 'GET', `calendars/${cal}/events?${base}&maxResults=250${pageToken ? `&pageToken=${enc(pageToken)}` : ''}`)
    for (const ev of res?.items ?? []) {
      if (!ev?.id || ev.id.length > 1024) continue
      const row = byGoogleId.get(ev.id)
      if (ev.status === 'cancelled') {
        if (row && !row.deleted_at) {
          await admin.from('calendar_events').update({ deleted_at: new Date().toISOString(), external_updated_at: ev.updated ?? null, external_synced_at: MARK() }).eq('id', row.id)
          touched.add(row.id)
          removed++
        }
        continue
      }
      const fields = fromGoogle(ev, timeZone)
      if (!fields) continue
      if (!row) {
        const { error } = await admin.from('calendar_events').insert({
          user_id: link.user_id,
          kind: 'appointment',
          source: 'google',
          external_calendar_id: link.calendar_id,
          external_event_id: ev.id,
          external_updated_at: ev.updated ?? null,
          external_synced_at: MARK(),
          ...fields,
        })
        if (!error) pulled++
        continue
      }
      if (row.deleted_at) continue // excluído no LUME: vai ser apagado no Google abaixo
      if (resolve(row, ev) === 'pull') {
        const { error } = await admin.from('calendar_events').update({ ...fields, external_updated_at: ev.updated ?? null, external_synced_at: MARK() }).eq('id', row.id)
        if (!error) {
          touched.add(row.id)
          pulled++
        }
      }
    }
    if (!res?.nextPageToken) break
    pageToken = res.nextPageToken
  }

  // 2) LUME → Google: criados, editados e excluídos desde a última vez
  const recent = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10)
  for (const row of all) {
    if (touched.has(row.id) || !changedInLume(row)) continue
    try {
      if (row.deleted_at) {
        if (!row.external_event_id) continue
        try {
          await google(access, 'DELETE', `calendars/${cal}/events/${enc(row.external_event_id)}`)
        } catch (e) {
          if (!(e instanceof GoogleError && (e.status === 404 || e.status === 410))) throw e
        }
        await admin.from('calendar_events').update({ external_synced_at: MARK() }).eq('id', row.id)
        removed++
        continue
      }
      // compromissos antigos que nunca foram para o Google ficam só no LUME
      if (!row.external_event_id && row.ends_on < recent && !row.recurrence_rule) continue
      const body = toGoogle(row, timeZone)
      let saved: GoogleEvent | null = null
      if (row.external_event_id) {
        try {
          saved = await google<GoogleEvent>(access, 'PATCH', `calendars/${cal}/events/${enc(row.external_event_id)}`, body)
        } catch (e) {
          if (!(e instanceof GoogleError && (e.status === 404 || e.status === 410))) throw e
        }
      }
      // novo, ou apagado no Google mas editado no LUME: cria de novo
      saved ??= await google<GoogleEvent>(access, 'POST', `calendars/${cal}/events`, body)
      await admin
        .from('calendar_events')
        .update({ external_event_id: saved.id, external_calendar_id: link.calendar_id, external_updated_at: saved.updated ?? null, external_synced_at: MARK() })
        .eq('id', row.id)
      pushed++
    } catch (e) {
      if (e instanceof GoogleError && e.status === 401) throw e
      // um evento que o Google recusa não trava os outros; tenta de novo na próxima
    }
  }

  await admin.from('google_calendar_links').update({ last_synced_at: startedAt.toISOString(), time_zone: timeZone, status: 'active' }).eq('user_id', link.user_id)
  return { pulled, pushed, removed }
}

/** Volta do Google depois da autorização (sem login: confere pelo `state`). */
async function callback(url: URL): Promise<Response> {
  const app = env('LUME_APP_URL').replace(/\/+$/, '')
  const back = (result: string) =>
    app ? Response.redirect(`${app}/agenda?google=${result}`, 302) : new Response('Pode fechar esta janela e voltar ao LUME.', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
  const state = url.searchParams.get('state') ?? ''
  const code = url.searchParams.get('code') ?? ''
  if (!/^[A-Za-z0-9_-]{20,128}$/.test(state)) return back('erro')

  const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } })
  const { data } = await admin.from('google_calendar_links').select('user_id, pending_until, refresh_token').eq('pending_state', state).maybeSingle()
  if (!data) return back('erro')
  await admin.from('google_calendar_links').update({ pending_state: null, pending_until: null }).eq('user_id', data.user_id)
  if (!code || !data.pending_until || Date.parse(data.pending_until) < Date.now()) return back(url.searchParams.get('error') === 'access_denied' ? 'cancelado' : 'erro')

  try {
    const tokens = await tokenRequest({ grant_type: 'authorization_code', code, redirect_uri: redirectUri() })
    const refresh = tokens.refresh_token ?? data.refresh_token
    if (!refresh || !tokens.access_token) return back('erro')
    const primary = await google<{ id?: string; timeZone?: string }>(tokens.access_token, 'GET', 'calendars/primary')
    await admin
      .from('google_calendar_links')
      .update({
        refresh_token: refresh,
        google_email: typeof primary?.id === 'string' ? primary.id.slice(0, 320) : null,
        ...(validZone(primary?.timeZone) ? { time_zone: primary!.timeZone } : {}),
        status: 'active',
        connected_at: new Date().toISOString(),
        last_synced_at: null,
      })
      .eq('user_id', data.user_id)
    return back('ok')
  } catch {
    return back('erro')
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const configured = !!(env('GOOGLE_CLIENT_ID') && env('GOOGLE_CLIENT_SECRET'))
  if (req.method === 'GET') return configured ? callback(new URL(req.url)) : new Response('not configured', { status: 503 })
  if (req.method !== 'POST') return fail('method', 405)

  const auth = req.headers.get('Authorization') ?? ''
  const asUser = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: auth } }, auth: { persistSession: false } })
  const { data: userData } = await asUser.auth.getUser(auth.replace(/^Bearer\s+/i, ''))
  const user = userData?.user
  if (!user) return fail('unauthorized', 401)

  let body: { action?: unknown; timeZone?: unknown }
  try {
    body = await req.json()
  } catch {
    return fail('bad_request', 400)
  }
  const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } })
  const { data: link } = await admin.from('google_calendar_links').select('user_id, google_email, calendar_id, refresh_token, time_zone, status, last_synced_at').eq('user_id', user.id).maybeSingle()
  const connected = !!link?.refresh_token && link.status !== 'pending'

  if (body.action === 'status')
    return reply({ configured, connected, email: connected ? link!.google_email : null, status: connected ? link!.status : null, lastSyncedAt: connected ? link!.last_synced_at : null })
  if (!configured) return fail('not_configured', 503)

  try {
    switch (body.action) {
      case 'connect': {
        const state = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('')
        const pending = { pending_state: state, pending_until: new Date(Date.now() + 15 * 60_000).toISOString() }
        const { error } = link
          ? await admin.from('google_calendar_links').update(pending).eq('user_id', user.id)
          : await admin.from('google_calendar_links').insert({ user_id: user.id, ...pending, ...(validZone(body.timeZone) ? { time_zone: body.timeZone } : {}) })
        if (error) return fail('db', 500)
        const params = new URLSearchParams({
          client_id: env('GOOGLE_CLIENT_ID'),
          redirect_uri: redirectUri(),
          response_type: 'code',
          scope: SCOPE,
          access_type: 'offline', // devolve o token de renovação
          prompt: 'consent',
          include_granted_scopes: 'true',
          state,
        })
        return reply({ url: `https://accounts.google.com/o/oauth2/v2/auth?${params}` })
      }
      case 'sync': {
        if (!connected) return fail('not_connected', 409)
        // no máximo uma sincronização a cada 20 segundos
        if (link!.last_synced_at && Date.now() - Date.parse(link!.last_synced_at) < 20_000) return reply({ pulled: 0, pushed: 0, removed: 0, skipped: true })
        const tz = validZone(body.timeZone) ? body.timeZone : link!.time_zone
        return reply(await sync(admin, link as Link, tz))
      }
      case 'disconnect': {
        if (link?.refresh_token) {
          await fetch(`https://oauth2.googleapis.com/revoke?token=${enc(link.refresh_token)}`, { method: 'POST' }).catch(() => null)
        }
        await admin.from('google_calendar_links').delete().eq('user_id', user.id)
        // o que veio do Google sai do LUME; o que nasceu no LUME fica (só perde o vínculo)
        // (apagados de vez: se conectar de novo, voltam do Google sem risco de apagar nada lá)
        await admin.from('calendar_events').delete().eq('user_id', user.id).eq('source', 'google')
        await admin.from('calendar_events').update({ external_event_id: null, external_calendar_id: null, external_updated_at: null, external_synced_at: null }).eq('user_id', user.id).eq('source', 'lume')
        return reply({ ok: true })
      }
      default:
        return fail('bad_request', 400)
    }
  } catch (e) {
    if (e instanceof GoogleError && e.status === 401) return fail('needs_action', 409)
    return fail('upstream', 502)
  }
})
