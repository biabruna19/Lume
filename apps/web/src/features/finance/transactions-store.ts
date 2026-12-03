import { useSyncExternalStore } from 'react'

import type { EntryType } from './parse-entry'

/**
 * Lançamentos financeiros.
 *
 * Até existir conta (Etapa 2), ficam salvos neste aparelho (localStorage).
 * Cada lançamento já nasce com `id` (UUID) — o mesmo `client_id` usado para
 * sincronizar com o banco sem duplicar (ver docs/03-banco-de-dados.md).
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
}

export const TX_STORAGE_KEY = 'lume.transactions.v1'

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
    write(getSnapshot().filter((t) => t.id !== id))
  },
  /** Só para testes. */
  reset() {
    cache = null
  },
}

export function useTransactions() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
