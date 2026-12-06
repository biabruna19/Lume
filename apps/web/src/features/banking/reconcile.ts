/**
 * Conciliação: cada movimentação vinda do banco (Open Finance ou OFX) é comparada com
 * os lançamentos do LUME e recebe uma sugestão para a pessoa revisar:
 *
 * - **conciliar** com um lançamento feito à mão (mesmo valor, data próxima, mesma
 *   conta/cartão quando os dois dizem qual é): não duplica a despesa;
 * - **importar** como lançamento novo, já com categoria;
 * - **ignorar** (pagamento de fatura visto da conta ou do cartão: os gastos já vêm do cartão).
 *
 * Nada é gravado aqui: `applyDecisions` grava só o que a pessoa confirmou.
 */
import { occurredAtFor, transactionsStore, type Transaction } from '@/features/finance/transactions-store'
import { dayOf, type Day } from '@/features/planner/days'

import { describeImported } from './describe'

export type ImportedTx = {
  key: string
  source: 'pluggy' | 'ofx'
  direction: 'debit' | 'credit'
  amountCents: number
  description: string
  purchaseOn: Day
  postedOn: Day
  /** Ainda não processada pelo banco: só aparece, não dá para importar. */
  pending: boolean
  accountKind: 'checking' | 'savings' | 'credit_card'
  /** Conta ou cartão do LUME que corresponde à conta do banco. */
  methodId?: string
  accountName: string
  installment?: { number: number; count: number }
}

export type Suggestion =
  | { kind: 'match'; tx: Transaction }
  | { kind: 'new'; type: 'expense' | 'income'; description: string; category: string }
  | { kind: 'skip'; reason: string }

export type ReviewItem = ImportedTx & (
  | { state: 'done'; tx: Transaction }
  | { state: 'ignored' }
  | { state: 'pending' }
  | { state: 'review'; suggestion: Suggestion; alternatives: Transaction[] }
)

const CARD_PAYMENT = /\b(pagamento|pagto|pgto|pag)\b.*\b(fatura|cart[aã]o|cartao)\b|\bfatura\b.*\b(cart[aã]o|cartao|paga)\b|\bpagamento recebido\b/i
const WINDOW = 4

const dayDiff = (a: Day, b: Day) => Math.abs(Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8)) - Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8))) / 86_400_000
const words = (s: string) => new Set(s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2))
function similarity(a: string, b: string): number {
  const x = words(a)
  const y = words(b)
  let n = 0
  for (const w of x) if (y.has(w)) n++
  return n / Math.max(1, Math.min(x.size, y.size))
}

/** Datas em que o lançamento manual costuma estar (parcela N: N-1 meses depois da compra). */
function expectedDays(item: ImportedTx): Day[] {
  if (!item.installment || item.installment.number < 2) return [item.purchaseOn, item.postedOn]
  const [y, m, d] = item.purchaseOn.split('-').map(Number)
  const shifted = new Date(y, m - 1 + item.installment.number - 1, Math.min(d, new Date(y, m + item.installment.number - 1, 0).getDate()))
  return [dayOf(shifted), item.postedOn]
}

function fits(item: ImportedTx, t: Transaction): boolean {
  if (t.importKey || t.amountCents !== item.amountCents) return false
  if (item.direction === 'debit') {
    if (item.accountKind === 'credit_card' ? t.type !== 'expense' : !(t.type === 'expense' || t.type === 'payment' || t.type === 'transfer')) return false
    if (item.methodId && t.methodId && t.methodId !== item.methodId) return false
  } else {
    if (item.accountKind === 'credit_card') {
      if (t.type !== 'payment' || (item.methodId && t.toMethodId !== item.methodId)) return false
    } else {
      if (t.type !== 'income' && t.type !== 'transfer') return false
      const to = t.type === 'transfer' ? t.toMethodId : t.methodId
      if (item.methodId && to && to !== item.methodId) return false
    }
  }
  const day = dayOf(new Date(t.occurredAt))
  return expectedDays(item).some((d) => dayDiff(d, day) <= WINDOW)
}

function closeness(item: ImportedTx, t: Transaction): number {
  const day = dayOf(new Date(t.occurredAt))
  const dist = Math.min(...expectedDays(item).map((d) => dayDiff(d, day)))
  return dist - similarity(item.description, t.description) * 2 - (item.methodId && t.methodId === item.methodId ? 1 : 0)
}

/** Monta a lista de revisão. Cada lançamento manual é sugerido para no máximo uma movimentação. */
export function review(items: ImportedTx[], txs: Transaction[], ignored: ReadonlySet<string>, learned: Record<string, string> = {}): ReviewItem[] {
  const byKey = new Map(txs.filter((t) => t.importKey).map((t) => [t.importKey!, t]))
  const used = new Set<string>()
  const sorted = [...items].sort((a, b) => b.purchaseOn.localeCompare(a.purchaseOn) || a.key.localeCompare(b.key))
  // primeiro as que têm um só candidato (assim as ambíguas não "roubam" o par certo)
  const candidates = new Map(sorted.map((i) => [i.key, byKey.has(i.key) || ignored.has(i.key) || i.pending ? [] : txs.filter((t) => fits(i, t)).sort((a, b) => closeness(i, a) - closeness(i, b))]))
  const order = [...sorted].sort((a, b) => candidates.get(a.key)!.length - candidates.get(b.key)!.length)
  const chosen = new Map<string, Transaction>()
  for (const i of order) {
    const pick = candidates.get(i.key)!.find((t) => !used.has(t.id))
    if (pick) {
      used.add(pick.id)
      chosen.set(i.key, pick)
    }
  }

  return sorted.map((i): ReviewItem => {
    const done = byKey.get(i.key)
    if (done) return { ...i, state: 'done', tx: done }
    if (ignored.has(i.key)) return { ...i, state: 'ignored' }
    if (i.pending) return { ...i, state: 'pending' }
    const match = chosen.get(i.key)
    const alternatives = candidates.get(i.key)!.filter((t) => t !== match)
    if (match) return { ...i, state: 'review', suggestion: { kind: 'match', tx: match }, alternatives }
    if (CARD_PAYMENT.test(i.description) && (i.accountKind === 'credit_card' ? i.direction === 'credit' : i.direction === 'debit'))
      return { ...i, state: 'review', suggestion: { kind: 'skip', reason: 'Pagamento de fatura: os gastos já entram pelo cartão.' }, alternatives }
    const type = i.direction === 'debit' ? 'expense' : 'income'
    // crédito no cartão que não é pagamento: estorno. Entra como entrada para não sumir.
    const { description, category } = describeImported(i.description, type, learned)
    const label = i.installment ? `${description} (${i.installment.number}/${i.installment.count})` : description
    return { ...i, state: 'review', suggestion: { kind: 'new', type, description: label.slice(0, 120), category }, alternatives }
  })
}

export type Decision = { item: ImportedTx; action: 'import'; type: 'expense' | 'income'; description: string; category: string } | { item: ImportedTx; action: 'link'; txId: string } | { item: ImportedTx; action: 'ignore' }

/** A decisão padrão de um item em revisão (o que "Aplicar sugestões" faz). */
export function suggested(item: Extract<ReviewItem, { state: 'review' }>): Decision {
  const s = item.suggestion
  if (s.kind === 'match') return { item, action: 'link', txId: s.tx.id }
  if (s.kind === 'skip') return { item, action: 'ignore' }
  return { item, action: 'import', type: s.type, description: s.description, category: s.category }
}

/** Grava as decisões confirmadas. Devolve quantas de cada. */
export function applyDecisions(decisions: Decision[], ignore: (keys: string[]) => void, now = new Date()) {
  const imports = decisions.filter((d): d is Extract<Decision, { action: 'import' }> => d.action === 'import')
  const created = transactionsStore.addImported(
    imports.map((d) => ({
      description: d.description,
      amountCents: d.item.amountCents,
      type: d.type,
      category: d.category,
      occurredAt: occurredAtFor(d.item.purchaseOn, now),
      importKey: d.item.key,
      ...(d.item.methodId ? { methodId: d.item.methodId } : {}),
    })),
  )
  let linked = 0
  for (const d of decisions) {
    if (d.action !== 'link') continue
    try {
      transactionsStore.linkImport(d.txId, d.item.key)
      linked++
    } catch {
      // já conciliada em outro lugar: nada a fazer
    }
  }
  const skipped = decisions.filter((d) => d.action === 'ignore').map((d) => d.item.key)
  if (skipped.length) ignore(skipped)
  return { imported: created.length, linked, ignored: skipped.length }
}
