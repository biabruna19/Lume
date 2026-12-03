import { isoDate } from './parse-entry'
import type { CreditCard, MoneyAccount } from './accounts-store'
import type { Transaction } from './transactions-store'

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

export function statementFor(card: Pick<CreditCard, 'closingDay' | 'dueDay'>, purchaseOn: string): Statement {
  const [y, m, d] = purchaseOn.split('-').map(Number)
  const closingThisMonth = dayIn(y, m - 1, card.closingDay)
  const closes = d < closingThisMonth.getDate() ? closingThisMonth : dayIn(y, m, card.closingDay)
  const due = dayIn(closes.getFullYear(), closes.getMonth() + (card.dueDay > card.closingDay ? 0 : 1), card.dueDay)
  return { key: isoDate(closes).slice(0, 7), closesOn: isoDate(closes), dueOn: isoDate(due) }
}

/** Valor da compra na fatura (estorno/entrada no cartão abate). */
const onBill = (t: Transaction) => (t.type === 'expense' ? t.amountCents : -t.amountCents)

export type CardSummary = {
  /** Fatura aberta agora (recebe as compras de hoje). */
  current: Statement & { totalCents: number }
  /** Faturas fechadas que ainda não venceram. */
  closedUnpaidCents: number
  /** Parcelas já lançadas para as próximas faturas. */
  futureCents: number
  /** Limite comprometido = fechadas a vencer + atual + futuras. */
  usedCents: number
  availableCents: number | null
}

/**
 * Resumo do cartão. Enquanto o pagamento de faturas não existe (Etapa 5),
 * faturas já vencidas são consideradas pagas.
 */
export function cardSummary(card: CreditCard, txs: Transaction[], today: Date): CardSummary {
  const todayIso = isoDate(today)
  const current = statementFor(card, todayIso)
  let currentCents = 0
  let closedUnpaid = 0
  let future = 0
  for (const t of txs) {
    if (t.methodId !== card.id) continue
    const s = statementFor(card, isoDate(new Date(t.occurredAt)))
    if (s.key === current.key) currentCents += onBill(t)
    else if (s.key > current.key) future += onBill(t)
    else if (s.dueOn >= todayIso) closedUnpaid += onBill(t)
  }
  const used = closedUnpaid + currentCents + future
  return {
    current: { ...current, totalCents: currentCents },
    closedUnpaidCents: closedUnpaid,
    futureCents: future,
    usedCents: used,
    availableCents: card.limitCents === null ? null : card.limitCents - used,
  }
}

/** Saldo da conta: saldo inicial + entradas − saídas registradas nela até `until`. */
export function accountBalanceCents(account: MoneyAccount, txs: Transaction[], until: Date = new Date()): number {
  return txs.reduce(
    (s, t) => (t.methodId === account.id && new Date(t.occurredAt) <= until ? s + (t.type === 'income' ? t.amountCents : -t.amountCents) : s),
    account.openingBalanceCents,
  )
}
