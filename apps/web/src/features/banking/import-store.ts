import { useSyncExternalStore } from 'react'

import type { BankSnapshot } from './bank-api'
import type { ImportedTx } from './reconcile'

/**
 * Movimentações que a pessoa escolheu ignorar na revisão (ex.: pagamento de fatura).
 * Ficam neste aparelho; as importadas e conciliadas não precisam disso, porque o próprio
 * lançamento guarda a chave da movimentação (e sincroniza).
 */
const KEY = 'lume.import-ignored.v1'
const MAX = 5000

let cache: ReadonlySet<string> | null = null
const listeners = new Set<() => void>()
function read(): ReadonlySet<string> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
  } catch {
    return new Set()
  }
}
const snapshot = () => (cache ??= read())
function write(next: string[]) {
  const list = next.slice(-MAX)
  cache = new Set(list)
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    // sem armazenamento: vale nesta sessão
  }
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

export const ignoredImports = {
  get: snapshot,
  add(keys: string[]) {
    write([...snapshot(), ...keys.filter((k) => !snapshot().has(k))])
  },
  remove(key: string) {
    write([...snapshot()].filter((k) => k !== key))
  },
  clear() {
    write([])
    try {
      localStorage.removeItem(KEY)
    } catch {
      // nada
    }
  },
  /** Só para testes. */
  reset() {
    cache = null
  },
}
export const useIgnoredImports = () => useSyncExternalStore(subscribe, snapshot, snapshot)

/** Movimentações do Open Finance → itens para revisar (com a conta do LUME vinculada). */
export function fromSnapshot(s: BankSnapshot): ImportedTx[] {
  const accounts = new Map(s.accounts.map((a) => [a.id, a]))
  return s.transactions.flatMap((t): ImportedTx[] => {
    const a = accounts.get(t.accountId)
    if (!a) return []
    return [{
      key: `pluggy:${t.providerTransactionId}`,
      source: 'pluggy',
      direction: t.direction,
      amountCents: t.amountCents,
      description: t.description,
      purchaseOn: t.purchaseOn,
      postedOn: t.postedOn,
      pending: t.status === 'pending',
      accountKind: a.kind,
      accountName: a.name,
      ...(a.linkedMethodId ? { methodId: a.linkedMethodId } : {}),
      ...(t.installmentNumber && t.installmentCount ? { installment: { number: t.installmentNumber, count: t.installmentCount } } : {}),
    }]
  })
}
