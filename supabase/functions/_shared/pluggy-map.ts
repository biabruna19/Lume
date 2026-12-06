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
