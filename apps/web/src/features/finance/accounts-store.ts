import { useSyncExternalStore } from 'react'

/**
 * Contas (corrente, poupança, carteira, dinheiro) e cartões de crédito.
 *
 * Como os lançamentos, ficam neste aparelho (cache e fila offline) e, com conta,
 * sobem para `accounts` e `cards`. O `id` (UUID) nasce aqui e é o mesmo no banco.
 * Valores sempre em centavos inteiros.
 */
export type AccountKind = 'checking' | 'savings' | 'wallet' | 'cash' | 'investment'

export type MoneyAccount = {
  kind: 'account'
  id: string
  name: string
  accountKind: AccountKind
  /** Saldo antes dos lançamentos registrados no LUME. */
  openingBalanceCents: number
  createdAt: string
  synced?: boolean
}

export type CreditCard = {
  kind: 'card'
  id: string
  name: string
  /** Limite total (opcional). */
  limitCents: number | null
  /** Dia do mês em que a fatura fecha (1–31; em meses curtos, o último dia). */
  closingDay: number
  /** Dia do mês em que a fatura vence. */
  dueDay: number
  /** Conta que paga a fatura (opcional). */
  payAccountId: string | null
  createdAt: string
  synced?: boolean
}

export type PaymentMethod = MoneyAccount | CreditCard

/** A conta do débito: a corrente; sem ela, carteira, dinheiro ou poupança. */
export function debitAccount(methods: PaymentMethod[]): MoneyAccount | undefined {
  const accounts = methods.filter((m): m is MoneyAccount => m.kind === 'account')
  for (const k of ['checking', 'wallet', 'cash', 'savings'] as const) {
    const found = accounts.find((a) => a.accountKind === k)
    if (found) return found
  }
  return undefined
}

export const accountKindLabel: Record<AccountKind, string> = {
  checking: 'Conta corrente',
  savings: 'Poupança',
  wallet: 'Carteira',
  cash: 'Dinheiro',
  investment: 'Investimento',
}

export const METHODS_KEY = 'lume.accounts.v1'
const DELETED_KEY = 'lume.accounts-deleted.v1'
const LAST_USED_KEY = 'lume.last-method.v1'

const isDay = (n: unknown) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 31

function sanitize(raw: unknown): PaymentMethod[] {
  if (!Array.isArray(raw)) return []
  return raw.filter((m): m is PaymentMethod => {
    if (!m || typeof m.id !== 'string' || typeof m.name !== 'string' || !m.name) return false
    if (m.kind === 'account') return m.accountKind in accountKindLabel && Number.isSafeInteger(m.openingBalanceCents)
    if (m.kind === 'card')
      return isDay(m.closingDay) && isDay(m.dueDay) && (m.limitCents === null || (Number.isSafeInteger(m.limitCents) && m.limitCents >= 0))
    return false
  })
}

type Deleted = { id: string; kind: PaymentMethod['kind'] }

function readJson(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
function writeJson(key: string, v: unknown) {
  try {
    if (v === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(v))
  } catch {
    // sem armazenamento: vale só nesta sessão
  }
}
const readDeleted = (): Deleted[] => {
  const v = readJson(DELETED_KEY)
  return Array.isArray(v) ? v.filter((d): d is Deleted => !!d && typeof d.id === 'string' && (d.kind === 'account' || d.kind === 'card')) : []
}

let cache: PaymentMethod[] | null = null
const listeners = new Set<() => void>()
const snapshot = () => (cache ??= sanitize(readJson(METHODS_KEY)))
function write(next: PaymentMethod[]) {
  cache = next
  writeJson(METHODS_KEY, next)
  listeners.forEach((l) => l())
}
function subscribe(l: () => void) {
  listeners.add(l)
  const onStorage = (e: StorageEvent) => {
    if (e.key === METHODS_KEY) {
      cache = null
      l()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(l)
    window.removeEventListener('storage', onStorage)
  }
}

const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

const byName = (a: PaymentMethod, b: PaymentMethod) => (a.kind === b.kind ? a.name.localeCompare(b.name, 'pt-BR') : a.kind === 'account' ? -1 : 1)

function check(m: PaymentMethod) {
  if (!sanitize([m]).length) throw new TypeError('Dados inválidos')
}

export type NewAccount = Omit<MoneyAccount, 'kind' | 'id' | 'createdAt' | 'synced'>
export type NewCard = Omit<CreditCard, 'kind' | 'id' | 'createdAt' | 'synced'>

export const accountsStore = {
  list: snapshot,
  get: (id: string | undefined | null) => (id ? snapshot().find((m) => m.id === id) : undefined),
  addAccount(input: NewAccount): MoneyAccount {
    const m: MoneyAccount = { ...input, name: input.name.trim().slice(0, 60), kind: 'account', id: newId(), createdAt: new Date().toISOString() }
    check(m)
    write([...snapshot(), m].sort(byName))
    return m
  },
  addCard(input: NewCard): CreditCard {
    const m: CreditCard = { ...input, name: input.name.trim().slice(0, 60), kind: 'card', id: newId(), createdAt: new Date().toISOString() }
    check(m)
    write([...snapshot(), m].sort(byName))
    return m
  },
  /** Edição: volta para a fila de sincronização. */
  update(id: string, patch: Partial<NewAccount> | Partial<NewCard>) {
    write(
      snapshot()
        .map((m) => {
          if (m.id !== id) return m
          const next = { ...m, ...patch, synced: false } as PaymentMethod
          if (patch.name !== undefined) next.name = patch.name.trim().slice(0, 60)
          check(next)
          return next
        })
        .sort(byName),
    )
  },
  /** Exclui a conta/cartão. Quem chama desliga os lançamentos (ver removePaymentMethod). */
  remove(id: string) {
    const m = snapshot().find((x) => x.id === id)
    if (!m) return
    if (m.synced) writeJson(DELETED_KEY, [...readDeleted(), { id, kind: m.kind }])
    // cartões pagos por esta conta deixam de ter conta pagadora
    write(snapshot().flatMap((x) => (x.id === id ? [] : x.kind === 'card' && x.payAccountId === id ? [{ ...x, payAccountId: null, synced: false }] : [x])))
    if (lastUsed() === id) writeJson(LAST_USED_KEY, null)
  },
  pending: () => snapshot().filter((m) => !m.synced),
  pendingDeletes: readDeleted,
  markDeletesSent(ids: string[]) {
    const left = readDeleted().filter((d) => !ids.includes(d.id))
    writeJson(DELETED_KEY, left.length ? left : null)
  },
  /** O banco passa a valer, mantendo o que ainda está na fila e escondendo o que foi apagado aqui. */
  replaceFromServer(server: Omit<PaymentMethod, 'synced'>[]) {
    const deleted = new Set(readDeleted().map((d) => d.id))
    const fromServer = server.filter((m) => !deleted.has(m.id)).map((m) => ({ ...m, synced: true }) as PaymentMethod)
    const ids = new Set(fromServer.map((m) => m.id))
    const queued = snapshot().filter((m) => !m.synced && !ids.has(m.id))
    write(sanitize([...queued, ...fromServer]).sort(byName))
  },
  lastUsed,
  setLastUsed(id: string | undefined) {
    writeJson(LAST_USED_KEY, id ?? null)
  },
  clear() {
    writeJson(DELETED_KEY, null)
    writeJson(LAST_USED_KEY, null)
    write([])
  },
  subscribe,
  /** Só para testes. */
  reset() {
    cache = null
  },
}

function lastUsed(): string | undefined {
  const v = readJson(LAST_USED_KEY)
  return typeof v === 'string' && snapshot().some((m) => m.id === v) ? v : undefined
}

export const usePaymentMethods = () => useSyncExternalStore(subscribe, snapshot, snapshot)
