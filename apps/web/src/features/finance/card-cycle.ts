import { isoDate } from './parse-entry'
import type { CreditCard, MoneyAccount } from './accounts-store'
import { isMovement, type Transaction } from './transactions-store'

/**
 * Ciclo de faturamento do cartão.
 * - A fatura fecha no `closingDay` (em meses mais curtos, no último dia).
 * - Compras feitas no dia do fechamento ou depois vão para a fatura seguinte
 *   (o "melhor dia de compra" é o próprio dia do fechamento).
 * - Vence no `dueDay` depois do fechamento: no mesmo mês se o dia de vencimento
 *   for maior que o de fechamento; senão, no mês seguinte.
 * Datas sempre AAAA-MM-DD locais; valores em centavos inteiros.
 */
const dayIn = (y: number, m: number, day: number) => new Date(y, m, Math.min(day, new Date(y, m + 1, 0).getDate()))

export type Statement = {
  /** Identifica a fatura: mês do fechamento (AAAA-MM). */
  key: string
  closesOn: string
  dueOn: string
}

/** A fatura que fecha no mês `key` (AAAA-MM). */
export function statementByKey(card: Pick<CreditCard, 'closingDay' | 'dueDay'>, key: string): Statement {
  const [y, m] = key.split('-').map(Number)
  const closes = dayIn(y, m - 1, card.closingDay)
  const due = dayIn(closes.getFullYear(), closes.getMonth() + (card.dueDay > card.closingDay ? 0 : 1), card.dueDay)
  return { key: isoDate(closes).slice(0, 7), closesOn: isoDate(closes), dueOn: isoDate(due) }
}

/** A fatura em que cai uma compra feita em `purchaseOn`. */
export function statementFor(card: Pick<CreditCard, 'closingDay' | 'dueDay'>, purchaseOn: string): Statement {
  const [y, m, d] = purchaseOn.split('-').map(Number)
  const closingThisMonth = dayIn(y, m - 1, card.closingDay)
  const closes = d < closingThisMonth.getDate() ? closingThisMonth : dayIn(y, m, card.closingDay)
  return statementByKey(card, isoDate(closes).slice(0, 7))
}

/** Valor da compra na fatura (estorno/entrada no cartão abate). */
const onBill = (t: Transaction) => (t.type === 'expense' ? t.amountCents : t.type === 'income' ? -t.amountCents : 0)

export type CardStatement = Statement & {
  /** Compras (e estornos) da fatura, da mais recente para a mais antiga. */
  items: Transaction[]
  payments: Transaction[]
  totalCents: number
  paidCents: number
  /** O que falta pagar (nunca negativo). */
  remainingCents: number
  status: 'aberta' | 'fechada' | 'vencida' | 'paga' | 'futura'
}

/** Faturas do cartão pelo ciclo de faturamento (não pelo mês da compra), em ordem. */
export function cardStatements(card: CreditCard, txs: Transaction[], today: Date): CardStatement[] {
  const todayIso = isoDate(today)
  const current = statementFor(card, todayIso)
  const map = new Map<string, CardStatement>()
  const entry = (s: Statement) => {
    let st = map.get(s.key)
    if (!st) map.set(s.key, (st = { ...s, items: [], payments: [], totalCents: 0, paidCents: 0, remainingCents: 0, status: 'futura' }))
    return st
  }
  for (const t of txs) {
    if (t.type === 'payment' && t.toMethodId === card.id && t.statement) {
      // a fatura paga é identificada pelo mês do fechamento
      const st = entry(statementByKey(card, t.statement))
      st.payments.push(t)
      st.paidCents += t.amountCents
    } else if (t.methodId === card.id && !isMovement(t)) {
      const st = entry(statementFor(card, isoDate(new Date(t.occurredAt))))
      st.items.push(t)
      st.totalCents += onBill(t)
    }
  }
  entry(current) // a fatura aberta aparece mesmo sem compras
  const byDate = (a: Transaction, b: Transaction) => b.occurredAt.localeCompare(a.occurredAt)
  return [...map.values()]
    .map((s) => {
      const remainingCents = Math.max(0, s.totalCents - s.paidCents)
      const status: CardStatement['status'] =
        s.key === current.key ? 'aberta' : s.key > current.key ? 'futura' : remainingCents === 0 ? 'paga' : s.dueOn >= todayIso ? 'fechada' : 'vencida'
      return { ...s, items: s.items.sort(byDate), payments: s.payments.sort(byDate), remainingCents, status }
    })
    .sort((a, b) => a.key.localeCompare(b.key))
}

export type CardSummary = {
  /** Fatura aberta agora (recebe as compras de hoje). */
  current: CardStatement
  /** Faturas fechadas ainda não pagas (a vencer + vencidas). */
  closedUnpaidCents: number
  /** Parte das fechadas que já passou do vencimento. */
  overdueCents: number
  /** Parcelas já lançadas para as próximas faturas. */
  futureCents: number
  /** Limite comprometido = fechadas em aberto + atual + futuras − pagamentos. */
  usedCents: number
  availableCents: number | null
}

export function cardSummary(card: CreditCard, txs: Transaction[], today: Date): CardSummary {
  const list = cardStatements(card, txs, today)
  const current = list.find((s) => s.status === 'aberta')!
  const sumOf = (pred: (s: CardStatement) => boolean) => list.filter(pred).reduce((a, s) => a + s.remainingCents, 0)
  const closedUnpaid = sumOf((s) => s.status === 'fechada' || s.status === 'vencida')
  const future = sumOf((s) => s.status === 'futura')
  const used = closedUnpaid + current.remainingCents + future
  return {
    current,
    closedUnpaidCents: closedUnpaid,
    overdueCents: sumOf((s) => s.status === 'vencida'),
    futureCents: future,
    usedCents: used,
    availableCents: card.limitCents === null ? null : card.limitCents - used,
  }
}

/**
 * Saldo da conta: saldo inicial + entradas − despesas registradas nela,
 * − transferências enviadas + recebidas − faturas pagas com ela, até `until`.
 */
export function accountBalanceCents(account: MoneyAccount, txs: Transaction[], until: Date = new Date()): number {
  let s = account.openingBalanceCents
  for (const t of txs) {
    if (new Date(t.occurredAt) > until) continue
    if (t.methodId === account.id) s += t.type === 'income' ? t.amountCents : -t.amountCents
    if (t.type === 'transfer' && t.toMethodId === account.id) s += t.amountCents
  }
  return s
}
