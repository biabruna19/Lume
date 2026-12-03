import { useSyncExternalStore } from 'react'

import type { EntryType } from './parse-entry'

/**
 * Lançamentos financeiros.
 *
 * Ficam salvos neste aparelho (localStorage), que funciona como cache e fila
 * offline. Com conta (Supabase), são enviados ao banco e `synced` vira true
 * (ver features/sync). Cada lançamento nasce com `id` (UUID), que é o
 * `client_id` no banco: reenviar o mesmo lançamento não duplica.
 * Valores sempre em centavos inteiros.
 */
export type Transaction = {
  id: string
  description: string
  amountCents: number
  type: EntryType
  category: string
  /** Data do lançamento (ISO). */
  occurredAt: string
  createdAt: string
  /** Já está no banco. Ausente/false = ainda na fila deste aparelho. */
  synced?: boolean
}

export const TX_STORAGE_KEY = 'lume.transactions.v1'
/** Ids apagados aqui que ainda precisam ser apagados no banco. */
export const TX_DELETED_KEY = 'lume.transactions-deleted.v1'

function sanitize(raw: unknown): Transaction[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (t): t is Transaction =>
      !!t &&
      typeof t.id === 'string' &&
      typeof t.description === 'string' &&
      Number.isSafeInteger(t.amountCents) &&
      t.amountCents > 0 &&
      (t.type === 'expense' || t.type === 'income') &&
      typeof t.category === 'string' &&
      (t.synced === undefined || typeof t.synced === 'boolean') &&
      !Number.isNaN(Date.parse(t.occurredAt)),
  )
}

function read(): Transaction[] {
  try {
    return sanitize(JSON.parse(localStorage.getItem(TX_STORAGE_KEY) ?? '[]'))
  } catch {
    return []
  }
}

function readDeleted(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(TX_DELETED_KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}
function writeDeleted(ids: string[]) {
  try {
    if (ids.length) localStorage.setItem(TX_DELETED_KEY, JSON.stringify(ids))
    else localStorage.removeItem(TX_DELETED_KEY)
  } catch {
    // sem armazenamento: a exclusão será refeita na próxima sincronização completa
  }
}

let cache: Transaction[] | null = null
const listeners = new Set<() => void>()

function getSnapshot() {
  cache ??= read()
  return cache
}

function write(next: Transaction[]) {
  cache = next
  try {
    localStorage.setItem(TX_STORAGE_KEY, JSON.stringify(next))
  } catch {
    // armazenamento cheio/indisponível: mantém em memória nesta sessão
  }
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  const onStorage = (e: StorageEvent) => {
    if (e.key === TX_STORAGE_KEY) {
      cache = read()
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

export const transactionsStore = {
  list: getSnapshot,
  add(input: Omit<Transaction, 'id' | 'createdAt' | 'occurredAt'> & { occurredAt?: string }): Transaction {
    if (!Number.isSafeInteger(input.amountCents) || input.amountCents <= 0) throw new TypeError('Valor inválido')
    const now = new Date().toISOString()
    const tx: Transaction = { ...input, id: newId(), occurredAt: input.occurredAt ?? now, createdAt: now }
    write([tx, ...getSnapshot()])
    return tx
  },
  remove(id: string) {
    const tx = getSnapshot().find((t) => t.id === id)
    if (tx?.synced) writeDeleted([...readDeleted(), id])
    write(getSnapshot().filter((t) => t.id !== id))
  },
  /** Lançamentos ainda não enviados ao banco. */
  pending: () => getSnapshot().filter((t) => !t.synced),
  /** Exclusões ainda não enviadas ao banco. */
  pendingDeletes: readDeleted,
  markDeletesSent(ids: string[]) {
    writeDeleted(readDeleted().filter((id) => !ids.includes(id)))
  },
  /**
   * Substitui o cache pelo que está no banco, mantendo o que ainda está na fila
   * (criado aqui e não enviado) e escondendo o que foi apagado aqui.
   */
  replaceFromServer(server: Omit<Transaction, 'synced'>[]) {
    const deleted = new Set(readDeleted())
    const fromServer = server.filter((t) => !deleted.has(t.id)).map((t) => ({ ...t, synced: true }))
    const ids = new Set(fromServer.map((t) => t.id))
    const queued = getSnapshot().filter((t) => !t.synced && !ids.has(t.id))
    const next = [...queued, ...fromServer].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt) || b.createdAt.localeCompare(a.createdAt))
    write(next)
  },
  /** Apaga tudo deste aparelho (ao sair da conta). */
  clear() {
    writeDeleted([])
    write([])
  },
  subscribe,
  /** Só para testes. */
  reset() {
    cache = null
  },
}

export function useTransactions() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
