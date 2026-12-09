// ARQUIVO ÚNICO PARA COLAR NO PAINEL DO SUPABASE (Edge Functions → Via Editor).
// Gerado de supabase/functions/bank/index.ts + _shared/pluggy-map.ts. Não edite aqui.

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

// ── conversão Pluggy → LUME (de _shared/pluggy-map.ts) ──
/**
 * Conversão das respostas da Pluggy para as tabelas do LUME (`bank_*`).
 *
 * Campos conferidos no SDK oficial `pluggy-sdk` (tipos Item, Account, Transaction).
 * Só funções puras: usadas pela Edge Function `bank` e testadas pelo Vitest do app.
 * Valores da API vêm em reais (número); aqui viram centavos inteiros pelo texto
 * com duas casas, sem conta com ponto flutuante.
 */

export type PluggyItem = {
  id: string
  connector?: { name?: string; imageUrl?: string } | null
  status?: string
  executionStatus?: string
  clientUserId?: string | null
  lastUpdatedAt?: string | null
}

export type PluggyAccount = {
  id: string
  itemId?: string
  type?: string
  subtype?: string
  number?: string | null
  balance?: number | null
  name?: string | null
  marketingName?: string | null
  currencyCode?: string | null
  creditData?: {
    creditLimit?: number | null
    availableCreditLimit?: number | null
    balanceCloseDate?: string | null
    balanceDueDate?: string | null
  } | null
}

export type PluggyTransaction = {
  id: string
  accountId?: string
  date?: string
  description?: string | null
  descriptionRaw?: string | null
  type?: string
  amount?: number | null
  currencyCode?: string | null
  category?: string | null
  status?: string
  creditCardMetadata?: {
    installmentNumber?: number | null
    totalInstallments?: number | null
    purchaseDate?: string | null
  } | null
}

export type ConnectionStatus = 'active' | 'updating' | 'needs_action' | 'error'

/** Reais (número da API) → centavos inteiros, pelo texto com 2 casas. */
export function reaisToCents(v: unknown): number | null {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null
  const [int, dec = '00'] = v.toFixed(2).split('.')
  const cents = Number(int.replace('-', '')) * 100 + Number(dec)
  if (!Number.isSafeInteger(cents)) return null
  return v < 0 ? -cents : cents
}

/** Data ISO (com ou sem hora) → AAAA-MM-DD. A Pluggy manda datas em UTC. */
export function isoDay(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(v)
  return m ? m[1] : null
}

/** Situação da conexão na Pluggy → situação mostrada no LUME. */
export function connectionStatus(item: PluggyItem): ConnectionStatus {
  switch (item.status) {
    case 'UPDATED':
      return 'active'
    case 'UPDATING':
    case 'MERGING':
      return 'updating'
    case 'WAITING_USER_INPUT':
    case 'WAITING_USER_ACTION':
    case 'LOGIN_ERROR':
      return 'needs_action'
    default:
      return 'error'
  }
}

export function connectionRow(item: PluggyItem) {
  const logo = item.connector?.imageUrl
  return {
    provider: 'pluggy' as const,
    provider_item_id: item.id,
    institution: (item.connector?.name ?? '').slice(0, 120),
    institution_logo: typeof logo === 'string' && /^https:\/\//.test(logo) && logo.length <= 500 ? logo : null,
    status: connectionStatus(item),
    provider_status: String(item.status ?? '').slice(0, 60),
  }
}

/** Conta da Pluggy → linha de `bank_accounts` (sem user_id e connection_id). */
export function accountRow(a: PluggyAccount) {
  const kind = a.type === 'CREDIT' || a.subtype === 'CREDIT_CARD' ? 'credit_card' : a.subtype === 'SAVINGS_ACCOUNT' ? 'savings' : 'checking'
  const digits = String(a.number ?? '').replace(/\D/g, '')
  const credit = a.creditData ?? null
  return {
    provider_account_id: a.id,
    kind,
    name: (a.marketingName || a.name || (kind === 'credit_card' ? 'Cartão' : 'Conta')).slice(0, 120),
    number_hint: digits.slice(-4),
    currency: (a.currencyCode ?? 'BRL').slice(0, 3),
    balance_cents: reaisToCents(a.balance) ?? 0,
    credit_limit_cents: kind === 'credit_card' ? (reaisToCents(credit?.creditLimit) ?? null) : null,
    available_limit_cents: kind === 'credit_card' ? (reaisToCents(credit?.availableCreditLimit) ?? null) : null,
    close_on: kind === 'credit_card' ? isoDay(credit?.balanceCloseDate) : null,
    due_on: kind === 'credit_card' ? isoDay(credit?.balanceDueDate) : null,
  }
}

/**
 * Movimentação da Pluggy → linha de `bank_transactions` (sem user_id e account_id).
 * A direção vem de `type` (DEBIT = saiu dinheiro; CREDIT = entrou), não do sinal do valor.
 * Volta null se faltar algo essencial (a movimentação é pulada).
 */
export function transactionRow(t: PluggyTransaction) {
  const cents = reaisToCents(t.amount)
  const posted = isoDay(t.date)
  if (!t.id || cents === null || cents === 0 || !posted) return null
  if (t.type !== 'DEBIT' && t.type !== 'CREDIT') return null
  const description = (t.description || t.descriptionRaw || '').replace(/\s+/g, ' ').trim().slice(0, 200) || 'Movimentação'
  const cc = t.creditCardMetadata ?? null
  const count = cc?.totalInstallments && cc.totalInstallments > 1 ? cc.totalInstallments : null
  return {
    provider_transaction_id: t.id,
    direction: t.type === 'DEBIT' ? 'debit' : 'credit',
    amount_cents: Math.abs(cents),
    currency: (t.currencyCode ?? 'BRL').slice(0, 3),
    description,
    provider_category: t.category ? t.category.slice(0, 80) : null,
    purchase_on: isoDay(cc?.purchaseDate) ?? posted,
    posted_on: posted,
    status: t.status === 'PENDING' ? 'pending' : 'posted',
    installment_number: count && cc?.installmentNumber && cc.installmentNumber > 0 ? cc.installmentNumber : null,
    installment_count: count,
  }
}

/** Cursor da próxima página (`next` da resposta de /v2/transactions). */
export function nextCursor(next: unknown): string | null {
  if (typeof next !== 'string' || !next) return null
  try {
    return new URL(next, 'https://api.pluggy.ai').searchParams.get('after')
  } catch {
    return null
  }
}
// ── fim de pluggy-map.ts ──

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
