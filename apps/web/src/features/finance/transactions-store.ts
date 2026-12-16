import { useSyncExternalStore } from 'react'

import { isoDate, type EntryType, type ParsedEntry } from './parse-entry'

/**
 * Lançamentos financeiros.
 *
 * Ficam salvos neste aparelho (localStorage), que funciona como cache e fila
 * offline. Com conta (Supabase), são enviados ao banco e `synced` vira true
 * (ver features/sync). Cada lançamento nasce com `id` (UUID), que é o
 * `client_id` no banco: reenviar o mesmo lançamento não duplica.
 * Valores sempre em centavos inteiros.
 */
/**
 * Tipos de movimento: despesa e entrada; transferência entre contas e pagamento
 * de fatura não são receita nem despesa (só mudam o dinheiro de lugar).
 */
export type TxType = EntryType | 'transfer' | 'payment'

export type Transaction = {
  id: string
  description: string
  /** Onde foi a compra. */
  place?: string
  amountCents: number
  type: TxType
  category: string
  /** Data do lançamento (ISO). */
  occurredAt: string
  createdAt: string
  /** Já está no banco. Ausente/false = ainda na fila deste aparelho. */
  synced?: boolean
  /** Compra parcelada: cada parcela é um lançamento no seu mês. */
  installment?: { group: string; number: number; count: number }
  /** Conta ou cartão usado (ver accounts-store). Ausente = não informado. */
  methodId?: string
  /** Transferência: conta de destino. Pagamento de fatura: o cartão. */
  toMethodId?: string
  /** Pagamento de fatura: qual fatura (mês do fechamento, AAAA-MM). */
  statement?: string
  /**
   * Movimentação do banco (Open Finance ou arquivo OFX) ligada a este lançamento.
   * Uma movimentação vira no máximo um lançamento: importar de novo não duplica.
   */
  importKey?: string
  /** Criado a partir de uma importação (e não lançado à mão e depois conciliado). */
  imported?: boolean
}

export const isMovement = (t: Pick<Transaction, 'type'>) => t.type === 'transfer' || t.type === 'payment'

/** Data do lançamento: hoje usa a hora atual; outro dia, meio-dia (evita trocar de dia por fuso). */
export function occurredAtFor(date: string, now = new Date()): string {
  if (date === isoDate(now)) return now.toISOString()
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d, 12).toISOString()
}

/** Mesmo dia N meses depois (31/01 + 1 mês = 28 ou 29/02). */
function addMonthsClamped(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number)
  const last = new Date(y, m - 1 + n + 1, 0).getDate()
  return isoDate(new Date(y, m - 1 + n, Math.min(d, last)))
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
      (t.type === 'expense' || t.type === 'income' || t.type === 'transfer' || t.type === 'payment') &&
      (t.toMethodId === undefined || typeof t.toMethodId === 'string') &&
      (t.importKey === undefined || (typeof t.importKey === 'string' && t.importKey.length > 0 && t.importKey.length <= 200)) &&
      (t.imported === undefined || typeof t.imported === 'boolean') &&
      (t.statement === undefined || (typeof t.statement === 'string' && /^\d{4}-\d{2}$/.test(t.statement))) &&
      typeof t.category === 'string' &&
      (t.synced === undefined || typeof t.synced === 'boolean') &&
      (t.methodId === undefined || typeof t.methodId === 'string') &&
      (t.installment === undefined ||
        (typeof t.installment?.group === 'string' && Number.isInteger(t.installment.number) && Number.isInteger(t.installment.count))) &&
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
  /** Salva o que o lançamento rápido entendeu; parcelas viram um lançamento por mês. */
  addEntry(entry: ParsedEntry, now = new Date()): Transaction[] {
    const base = { description: entry.description, ...(entry.place ? { place: entry.place } : {}), type: entry.type, category: entry.category, ...(entry.methodId ? { methodId: entry.methodId } : {}) }
    if (!entry.installments || entry.installments.length < 2) {
      return [transactionsStore.add({ ...base, amountCents: entry.amountCents, occurredAt: occurredAtFor(entry.date, now) })]
    }
    const group = newId()
    const count = entry.installments.length
    const created = entry.installments.map((cents, i): Transaction => ({
      ...base,
      id: newId(),
      amountCents: cents,
      occurredAt: occurredAtFor(addMonthsClamped(entry.date, i), now),
      createdAt: now.toISOString(),
      installment: { group, number: i + 1, count },
    }))
    write([...created, ...getSnapshot()])
    return created
  },
  /** Transferência entre contas. */
  addTransfer({ fromId, toId, amountCents, date, description }: { fromId: string; toId: string; amountCents: number; date: string; description: string }, now = new Date()) {
    if (fromId === toId) throw new TypeError('Escolha contas diferentes')
    return transactionsStore.add({ description, amountCents, type: 'transfer', category: 'Transferência', methodId: fromId, toMethodId: toId, occurredAt: occurredAtFor(date, now) })
  },
  /** Pagamento de fatura do cartão (sai da conta, se informada). */
  addCardPayment({ cardId, statement, fromId, amountCents, date, description }: { cardId: string; statement: string; fromId?: string; amountCents: number; date: string; description: string }, now = new Date()) {
    if (!/^\d{4}-\d{2}$/.test(statement)) throw new TypeError('Fatura inválida')
    return transactionsStore.add({
      description,
      amountCents,
      type: 'payment',
      category: 'Pagamento de fatura',
      ...(fromId ? { methodId: fromId } : {}),
      toMethodId: cardId,
      statement,
      occurredAt: occurredAtFor(date, now),
    })
  },
  /** Lançamentos já montados (contas fixas). Ids repetidos são ignorados. */
  addMany(items: Transaction[]) {
    const ids = new Set(getSnapshot().map((t) => t.id))
    const fresh = items.filter((t) => !ids.has(t.id) && Number.isSafeInteger(t.amountCents) && t.amountCents > 0)
    if (fresh.length) write([...fresh, ...getSnapshot()].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt) || b.createdAt.localeCompare(a.createdAt)))
  },
  /** Vários lançamentos de uma vez (importação revisada). Pula chaves que já existem. */
  addImported(inputs: (Omit<Transaction, 'id' | 'createdAt' | 'importKey' | 'imported'> & { importKey: string })[]): Transaction[] {
    const taken = new Set(getSnapshot().flatMap((t) => (t.importKey ? [t.importKey] : [])))
    const now = new Date().toISOString()
    const created: Transaction[] = []
    for (const input of inputs) {
      if (taken.has(input.importKey) || !Number.isSafeInteger(input.amountCents) || input.amountCents <= 0) continue
      taken.add(input.importKey)
      created.push({ ...input, id: newId(), createdAt: now, imported: true })
    }
    if (created.length) write([...created, ...getSnapshot()].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt) || b.createdAt.localeCompare(a.createdAt)))
    return created
  },
  /** Concilia: o lançamento feito à mão passa a ser a mesma coisa que a movimentação do banco. */
  linkImport(id: string, importKey: string) {
    if (getSnapshot().some((t) => t.importKey === importKey && t.id !== id)) throw new TypeError('Movimentação já conciliada')
    write(getSnapshot().map((t) => (t.id === id ? { ...t, importKey, synced: false } : t)))
  },
  /** Edição posterior: volta para a fila para subir de novo. */
  update(id: string, patch: Partial<Pick<Transaction, 'description' | 'place' | 'amountCents' | 'type' | 'category' | 'occurredAt' | 'methodId'>>) {
    if (patch.amountCents !== undefined && (!Number.isSafeInteger(patch.amountCents) || patch.amountCents <= 0)) throw new TypeError('Valor inválido')
    write(
      getSnapshot().map((t) => {
        if (t.id !== id) return t
        const next: Transaction = { ...t, ...patch, synced: false }
        if (!next.methodId) delete next.methodId
        return next
      }),
    )
  },
  /** Conta/cartão excluído: os lançamentos continuam, só deixam de estar ligados a ele. */
  detachMethod(methodId: string) {
    if (!getSnapshot().some((t) => t.methodId === methodId || t.toMethodId === methodId)) return
    write(
      getSnapshot().map((t) => {
        if (t.methodId !== methodId && t.toMethodId !== methodId) return t
        const next: Transaction = { ...t, synced: false }
        if (next.methodId === methodId) delete next.methodId
        if (next.toMethodId === methodId) delete next.toMethodId
        return next
      }),
    )
  },
  removeMany(ids: string[]) {
    const set = new Set(ids)
    const syncedIds = getSnapshot().filter((t) => set.has(t.id) && t.synced).map((t) => t.id)
    if (syncedIds.length) writeDeleted([...readDeleted(), ...syncedIds])
    write(getSnapshot().filter((t) => !set.has(t.id)))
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
