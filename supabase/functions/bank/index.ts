// LUME · integração bancária (Open Finance pela Pluggy), somente leitura.
//
// - A pessoa conecta o banco no widget da Pluggy (Pluggy Connect). A senha do banco vai
//   direto para a Pluggy: o LUME nunca recebe nem guarda senhas bancárias.
// - Esta função cria o token do widget, confere que a conexão é da pessoa, busca contas,
//   saldos e movimentações e grava em `bank_*` (o app só lê). Revogar apaga a conexão
//   na Pluggy e aqui.
// - Endpoints e campos conferidos no SDK oficial `pluggy-sdk` (POST /auth, POST
//   /connect_token, GET/PATCH/DELETE /items/{id}, GET /accounts, GET /v2/transactions).
// - Segredos (nunca no app nem no repositório): PLUGGY_CLIENT_ID e PLUGGY_CLIENT_SECRET.
//   Opcional: PLUGGY_INCLUDE_SANDBOX=true mostra os conectores de teste da Pluggy no widget.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'

import { accountRow, connectionRow, nextCursor, transactionRow, type PluggyAccount, type PluggyItem, type PluggyTransaction } from '../_shared/pluggy-map.ts'

const API = 'https://api.pluggy.ai'
const env = (k: string) => Deno.env.get(k) ?? ''
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors })
const fail = (code: string, status: number) => reply({ error: code }, status)

class PluggyError extends Error {
  status: number
  constructor(status: number) {
    super(`pluggy ${status}`)
    this.status = status
  }
}

// chave da API (vale por algumas horas): reaproveitada enquanto a instância vive
let apiKey: { value: string; until: number } | null = null
async function key(): Promise<string> {
  if (apiKey && apiKey.until > Date.now()) return apiKey.value
  const res = await fetch(`${API}/auth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientId: env('PLUGGY_CLIENT_ID'), clientSecret: env('PLUGGY_CLIENT_SECRET'), nonExpiring: false }),
  })
  if (!res.ok) throw new PluggyError(res.status)
  const body = await res.json()
  if (typeof body?.apiKey !== 'string') throw new PluggyError(502)
  apiKey = { value: body.apiKey, until: Date.now() + 60 * 60 * 1000 }
  return apiKey.value
}

async function pluggy<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API}/${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-API-KEY': await key() },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  if (!res.ok) throw new PluggyError(res.status)
  return (res.status === 204 ? null : await res.json()) as T
}

const enc = encodeURIComponent
const isId = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9-]{1,100}$/.test(v)
const dayMinus = (days: number, from = new Date()) => new Date(from.getTime() - days * 86_400_000).toISOString().slice(0, 10)

type Admin = SupabaseClient
type Connection = { id: string; user_id: string; provider_item_id: string; last_synced_at: string | null }

/** Busca contas e movimentações de uma conexão e grava. Devolve quantas movimentações vieram. */
async function syncConnection(admin: Admin, c: Connection): Promise<number> {
  const startedAt = new Date().toISOString()
  const item = await pluggy<PluggyItem>('GET', `items/${enc(c.provider_item_id)}`)
  const { provider: _p, provider_item_id: _i, ...status } = connectionRow(item)
  await admin.from('bank_connections').update(status).eq('id', c.id)

  // primeira vez: 90 dias; depois, desde 15 dias antes da última busca (pega ajustes do banco)
  const from = c.last_synced_at ? dayMinus(15, new Date(c.last_synced_at)) : dayMinus(90)
  const accounts = await pluggy<{ results?: PluggyAccount[] }>('GET', `accounts?itemId=${enc(c.provider_item_id)}`)
  let count = 0
  for (const a of accounts?.results ?? []) {
    const { data: acc, error } = await admin
      .from('bank_accounts')
      .upsert({ user_id: c.user_id, connection_id: c.id, ...accountRow(a) }, { onConflict: 'connection_id,provider_account_id' })
      .select('id')
      .single()
    if (error || !acc) throw new Error('db')

    let after: string | null = null
    for (let page = 0; page < 30; page++) {
      const q: string = `v2/transactions?accountId=${enc(a.id)}&dateFrom=${from}${after ? `&after=${enc(after)}` : ''}`
      const res = await pluggy<{ results?: PluggyTransaction[]; next?: string | null }>('GET', q)
      const rows = (res?.results ?? []).map(transactionRow).filter((r) => r !== null)
      if (rows.length) {
        const { error: txError } = await admin
          .from('bank_transactions')
          .upsert(rows.map((r) => ({ ...r, user_id: c.user_id, account_id: acc.id, fetched_at: startedAt })), { onConflict: 'account_id,provider_transaction_id' })
        if (txError) throw new Error('db')
        count += rows.length
      }
      after = nextCursor(res?.next)
      if (!after) break
    }
    // pendentes que o banco não mandou mais (viraram outra movimentação ou foram canceladas)
    await admin.from('bank_transactions').delete().eq('account_id', acc.id).eq('status', 'pending').lt('fetched_at', startedAt)
  }
  await admin.from('bank_connections').update({ last_synced_at: startedAt }).eq('id', c.id)
  return count
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return fail('method', 405)

  const auth = req.headers.get('Authorization') ?? ''
  const asUser = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: auth } }, auth: { persistSession: false } })
  const { data: userData } = await asUser.auth.getUser(auth.replace(/^Bearer\s+/i, ''))
  const user = userData?.user
  if (!user) return fail('unauthorized', 401)

  let body: { action?: unknown; itemId?: unknown; connectionId?: unknown }
  try {
    body = await req.json()
  } catch {
    return fail('bad_request', 400)
  }
  const configured = !!(env('PLUGGY_CLIENT_ID') && env('PLUGGY_CLIENT_SECRET'))
  if (body.action === 'status') return reply({ configured })
  if (!configured) return fail('not_configured', 503)

  const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } })
  const own = async (connectionId: unknown) => {
    if (typeof connectionId !== 'string') return null
    const { data } = await admin.from('bank_connections').select('id, user_id, provider_item_id, last_synced_at').eq('id', connectionId).eq('user_id', user.id).maybeSingle()
    return (data as Connection | null) ?? null
  }

  try {
    switch (body.action) {
      case 'connect_token': {
        // reconectar: só uma conexão da própria pessoa
        let itemId: string | undefined
        if (body.connectionId !== undefined) {
          const c = await own(body.connectionId)
          if (!c) return fail('not_found', 404)
          itemId = c.provider_item_id
        }
        const res = await pluggy<{ accessToken?: string }>('POST', 'connect_token', {
          ...(itemId ? { itemId } : {}),
          options: { clientUserId: user.id, avoidDuplicates: true },
        })
        if (!res?.accessToken) return fail('upstream', 502)
        return reply({ connectToken: res.accessToken, includeSandbox: env('PLUGGY_INCLUDE_SANDBOX') === 'true', updateItem: itemId ?? null })
      }
      case 'register': {
        if (!isId(body.itemId)) return fail('bad_request', 400)
        const item = await pluggy<PluggyItem>('GET', `items/${enc(body.itemId)}`)
        // o token do widget leva o id da pessoa: uma conexão de outra pessoa não entra
        if (item?.clientUserId !== user.id) return fail('forbidden', 403)
        const { data: existing } = await admin.from('bank_connections').select('user_id').eq('provider', 'pluggy').eq('provider_item_id', item.id).maybeSingle()
        if (existing && existing.user_id !== user.id) return fail('forbidden', 403)
        const { data: c, error } = await admin
          .from('bank_connections')
          .upsert({ user_id: user.id, ...connectionRow(item) }, { onConflict: 'provider,provider_item_id' })
          .select('id, user_id, provider_item_id, last_synced_at')
          .single()
        if (error || !c) return fail('db', 500)
        const imported = await syncConnection(admin, c as Connection)
        return reply({ connectionId: c.id, imported })
      }
      case 'sync': {
        const { data } = await admin.from('bank_connections').select('id, user_id, provider_item_id, last_synced_at').eq('user_id', user.id)
        const list = ((data ?? []) as Connection[]).filter((c) => body.connectionId === undefined || c.id === body.connectionId)
        let imported = 0
        let failed = 0
        for (const c of list) {
          // no máximo uma busca por minuto por conexão
          if (c.last_synced_at && Date.now() - Date.parse(c.last_synced_at) < 60_000) continue
          try {
            imported += await syncConnection(admin, c)
          } catch {
            failed++
            await admin.from('bank_connections').update({ status: 'error' }).eq('id', c.id)
          }
        }
        return reply({ imported, failed })
      }
      case 'refresh': {
        // pede à Pluggy para buscar de novo no banco (leva alguns minutos)
        const c = await own(body.connectionId)
        if (!c) return fail('not_found', 404)
        const item = await pluggy<PluggyItem>('PATCH', `items/${enc(c.provider_item_id)}`, { id: c.provider_item_id })
        const { provider: _p, provider_item_id: _i, ...status } = connectionRow(item)
        await admin.from('bank_connections').update(status).eq('id', c.id)
        return reply({ status: status.status })
      }
      case 'revoke': {
        const c = await own(body.connectionId)
        if (!c) return fail('not_found', 404)
        try {
          await pluggy('DELETE', `items/${enc(c.provider_item_id)}`)
        } catch (e) {
          // já não existe na Pluggy: segue e apaga aqui
          if (!(e instanceof PluggyError && e.status === 404)) throw e
        }
        // apaga a conexão; contas e movimentações do banco vão junto (cascade)
        await admin.from('bank_connections').delete().eq('id', c.id)
        return reply({ revoked: true })
      }
      default:
        return fail('bad_request', 400)
    }
  } catch (e) {
    if (e instanceof PluggyError && (e.status === 401 || e.status === 403)) return fail('not_configured', 503)
    return fail('upstream', 502)
  }
})
