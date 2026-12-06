import type { SupabaseClient } from '@supabase/supabase-js'

import type { Day } from '@/features/planner/days'

/**
 * Acesso aos dados bancários da conta: leitura direta das tabelas `bank_*` (RLS: só os
 * próprios) e ações pela Edge Function `bank` (a única que fala com a Pluggy e grava).
 */
export type BankConnection = {
  id: string
  institution: string
  institutionLogo: string | null
  status: 'active' | 'updating' | 'needs_action' | 'error'
  consentAt: string
  lastSyncedAt: string | null
}
export type BankAccount = {
  id: string
  connectionId: string
  kind: 'checking' | 'savings' | 'credit_card'
  name: string
  numberHint: string
  balanceCents: number
  creditLimitCents: number | null
  availableLimitCents: number | null
  dueOn: Day | null
  linkedMethodId: string | null
  updatedAt: string
}
export type BankTransaction = {
  id: string
  accountId: string
  providerTransactionId: string
  direction: 'debit' | 'credit'
  amountCents: number
  description: string
  purchaseOn: Day
  postedOn: Day
  status: 'posted' | 'pending'
  installmentNumber: number | null
  installmentCount: number | null
}
export type BankSnapshot = { connections: BankConnection[]; accounts: BankAccount[]; transactions: BankTransaction[] }

export class BankError extends Error {
  code: string
  constructor(code: string) {
    super(code)
    this.code = code
  }
}

export const bankErrorText = (code: string) =>
  ({
    offline: 'Sem internet agora. Tente de novo quando a conexão voltar.',
    not_configured: 'A conexão com bancos ainda não foi ligada no servidor do LUME.',
    unauthorized: 'Entre na sua conta de novo para continuar.',
    forbidden: 'Esta conexão não pertence à sua conta.',
    not_found: 'Conexão não encontrada. Atualize a página.',
  })[code] ?? 'Não foi possível falar com o banco agora. Tente de novo em instantes.'

export type ConnectStart = { connectToken: string; includeSandbox: boolean; updateItem: string | null }

export type BankApi = {
  configured(): Promise<boolean>
  load(): Promise<BankSnapshot>
  connectToken(connectionId?: string): Promise<ConnectStart>
  register(itemId: string): Promise<{ imported: number }>
  sync(): Promise<{ imported: number; failed: number }>
  refresh(connectionId: string): Promise<void>
  revoke(connectionId: string): Promise<void>
  link(accountId: string, methodId: string | null): Promise<void>
}

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v))

export function supabaseBankApi(sb: SupabaseClient): BankApi {
  async function call<T>(action: string, extra: Record<string, unknown> = {}): Promise<T> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) throw new BankError('offline')
    const { data, error } = await sb.functions.invoke('bank', { body: { action, ...extra } })
    if (error) {
      let code = 'upstream'
      const ctx = (error as { context?: Response }).context
      if (ctx && typeof ctx.json === 'function') code = ((await ctx.json().catch(() => null)) as { error?: string } | null)?.error ?? (ctx.status === 404 ? 'not_configured' : code)
      throw new BankError(code)
    }
    return data as T
  }
  const check = (error: unknown) => {
    if (error) throw new BankError('upstream')
  }

  return {
    async configured() {
      try {
        return !!(await call<{ configured?: boolean }>('status')).configured
      } catch (e) {
        if (e instanceof BankError && e.code === 'not_configured') return false
        throw e
      }
    },
    async load() {
      const since = new Date(Date.now() - 120 * 86_400_000).toISOString().slice(0, 10)
      const [c, a, t] = await Promise.all([
        sb.from('bank_connections').select('id, institution, institution_logo, status, consent_at, last_synced_at').order('created_at'),
        sb.from('bank_accounts').select('id, connection_id, kind, name, number_hint, balance_cents, credit_limit_cents, available_limit_cents, due_on, linked_method_id, updated_at').order('name'),
        sb.from('bank_transactions').select('id, account_id, provider_transaction_id, direction, amount_cents, description, purchase_on, posted_on, status, installment_number, installment_count').gte('purchase_on', since).order('purchase_on', { ascending: false }).limit(3000),
      ])
      check(c.error ?? a.error ?? t.error)
      return {
        connections: (c.data ?? []).map((r) => ({ id: r.id, institution: r.institution || 'Banco', institutionLogo: r.institution_logo, status: r.status, consentAt: r.consent_at, lastSyncedAt: r.last_synced_at })),
        accounts: (a.data ?? []).map((r) => ({
          id: r.id, connectionId: r.connection_id, kind: r.kind, name: r.name, numberHint: r.number_hint, balanceCents: Number(r.balance_cents),
          creditLimitCents: num(r.credit_limit_cents), availableLimitCents: num(r.available_limit_cents), dueOn: r.due_on, linkedMethodId: r.linked_method_id, updatedAt: r.updated_at,
        })),
        transactions: (t.data ?? []).map((r) => ({
          id: r.id, accountId: r.account_id, providerTransactionId: r.provider_transaction_id, direction: r.direction, amountCents: Number(r.amount_cents), description: r.description,
          purchaseOn: r.purchase_on, postedOn: r.posted_on, status: r.status, installmentNumber: r.installment_number, installmentCount: r.installment_count,
        })),
      }
    },
    connectToken: (connectionId) => call<ConnectStart>('connect_token', connectionId ? { connectionId } : {}),
    register: (itemId) => call('register', { itemId }),
    sync: () => call('sync'),
    async refresh(connectionId) {
      await call('refresh', { connectionId })
    },
    async revoke(connectionId) {
      await call('revoke', { connectionId })
    },
    async link(accountId, methodId) {
      const { error } = await sb.from('bank_accounts').update({ linked_method_id: methodId }).eq('id', accountId)
      check(error)
    },
  }
}
