import type { PaymentMethod } from '@/features/finance/accounts-store'
import { merchantKey } from '@/features/finance/parse-entry'
import { inPeriod, monthPeriod, spendingByCategory } from '@/features/finance/selectors'
import type { Transaction } from '@/features/finance/transactions-store'

/**
 * Fechamento mensal ("fatura inteligente"), calculado dos lançamentos.
 * Sempre em centavos inteiros. Mês = data do lançamento (data da compra);
 * as faturas de cartão pelo ciclo de faturamento ficam em finance/card-cycle.
 * Transferências e pagamentos de fatura não são receita nem despesa.
 */
export type MonthKey = string // AAAA-MM

export const monthKey = (d: Date): MonthKey => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
export const monthStart = (m: MonthKey) => {
  const [y, mm] = m.split('-').map(Number)
  return new Date(y, mm - 1, 1)
}
export const shiftMonth = (m: MonthKey, n: number) => {
  const d = monthStart(m)
  return monthKey(new Date(d.getFullYear(), d.getMonth() + n, 1))
}
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
/** "Dezembro de 2026" (só a primeira letra maiúscula). */
export const monthTitle = (m: MonthKey) => {
  const n = monthName(m)
  return n[0].toUpperCase() + n.slice(1)
}
export const monthName = (m: MonthKey, withYear = true) => {
  const d = monthStart(m)
  return `${MONTHS[d.getMonth()]}${withYear ? ` de ${d.getFullYear()}` : ''}`
}

export type Ranked = { key: string; label: string; cents: number; count: number }

const expenses = (txs: Transaction[]) => txs.filter((t) => t.type === 'expense')
const sum = (txs: Transaction[]) => txs.reduce((s, t) => s + t.amountCents, 0)
const byDateDesc = (a: Transaction, b: Transaction) => b.occurredAt.localeCompare(a.occurredAt) || b.createdAt.localeCompare(a.createdAt)

function rank(txs: Transaction[], keyOf: (t: Transaction) => string, labelOf: (t: Transaction) => string): Ranked[] {
  const map = new Map<string, Ranked>()
  for (const t of txs) {
    const key = keyOf(t)
    const r = map.get(key) ?? { key, label: labelOf(t), cents: 0, count: 0 }
    r.cents += t.amountCents
    r.count += 1
    map.set(key, r)
  }
  return [...map.values()].sort((a, b) => b.cents - a.cents || a.label.localeCompare(b.label, 'pt-BR'))
}

/** Variação percentual inteira; null sem base. */
export const changePct = (now: number, before: number) => (before > 0 ? Math.round(((now - before) * 100) / before) : null)

export type MonthlyReport = {
  month: MonthKey
  /** O mês ainda não terminou (fechamento parcial). */
  partial: boolean
  incomeCents: number
  expenseCents: number
  /** Entradas − despesas do mês. */
  netCents: number
  /** Percentual das entradas que sobrou (null sem entradas). */
  savingsPct: number | null
  previous: { incomeCents: number; expenseCents: number; expenseChangePct: number | null; incomeChangePct: number | null }
  byCategory: { category: string; cents: number; pct: number; previousCents: number }[]
  byMerchant: Ranked[]
  byMethod: Ranked[]
  biggest: Transaction[]
  subscriptions: Transaction[]
  /** Mesmo estabelecimento em pelo menos 2 dos 3 meses anteriores (sem contar parcelas). */
  recurring: { label: string; cents: number; months: number }[]
  installments: { tx: Transaction; remainingCents: number }[]
  /** Gastos dos últimos 6 meses (o último é este). */
  evolution: { month: MonthKey; cents: number }[]
  /** Dinheiro que só trocou de lugar (fora de entradas e despesas). */
  transfersCents: number
  cardPaymentsCents: number
  /** Todos os lançamentos do mês, do mais recente ao mais antigo. */
  statement: Transaction[]
}

export function buildMonthlyReport(txs: Transaction[], methods: PaymentMethod[], month: MonthKey, now = new Date()): MonthlyReport {
  const ref = monthStart(month)
  const period = monthPeriod(ref)
  const inMonth = inPeriod(txs, period).sort(byDateDesc)
  const prev = inPeriod(txs, monthPeriod(ref, -1))
  const out = expenses(inMonth)
  const incomeCents = sum(inMonth.filter((t) => t.type === 'income'))
  const expenseCents = sum(out)
  const prevIncome = sum(prev.filter((t) => t.type === 'income'))
  const prevExpense = sum(expenses(prev))

  const prevByCat = new Map(spendingByCategory(txs, monthPeriod(ref, -1)).rows.map((r) => [r.category, r.cents]))
  const methodName = new Map(methods.map((m) => [m.id, m.kind === 'card' ? `Cartão ${m.name}` : m.name]))

  // recorrentes: estabelecimento com gasto neste mês e em ≥ 2 dos 3 anteriores
  const seenIn = (offset: number) => new Set(expenses(inPeriod(txs, monthPeriod(ref, offset))).filter((t) => !t.installment).map((t) => merchantKey(t.description)))
  const before = [seenIn(-1), seenIn(-2), seenIn(-3)]
  const recurring = rank(out.filter((t) => !t.installment), (t) => merchantKey(t.description), (t) => t.description)
    .map((r) => ({ label: r.label, cents: r.cents, months: 1 + before.filter((s) => s.has(r.key)).length }))
    .filter((r) => r.months >= 3)

  return {
    month,
    partial: now < period.to,
    incomeCents,
    expenseCents,
    netCents: incomeCents - expenseCents,
    savingsPct: incomeCents > 0 ? Math.round(((incomeCents - expenseCents) * 100) / incomeCents) : null,
    previous: { incomeCents: prevIncome, expenseCents: prevExpense, expenseChangePct: changePct(expenseCents, prevExpense), incomeChangePct: changePct(incomeCents, prevIncome) },
    byCategory: spendingByCategory(txs, period).rows.map((r) => ({ ...r, previousCents: prevByCat.get(r.category) ?? 0 })),
    byMerchant: rank(out, (t) => merchantKey(t.description) || t.description, (t) => t.description).slice(0, 8),
    byMethod: rank(out, (t) => (t.methodId && methodName.has(t.methodId) ? t.methodId : '-'), (t) => (t.methodId && methodName.get(t.methodId)) || 'Não informado'),
    biggest: [...out].sort((a, b) => b.amountCents - a.amountCents).slice(0, 5),
    subscriptions: out.filter((t) => t.category === 'Assinaturas'),
    recurring,
    installments: out
      .filter((t) => t.installment)
      .map((tx) => ({ tx, remainingCents: tx.amountCents * (tx.installment!.count - tx.installment!.number) })),
    evolution: Array.from({ length: 6 }, (_, i) => {
      const m = shiftMonth(month, i - 5)
      return { month: m, cents: sum(expenses(inPeriod(txs, monthPeriod(monthStart(m))))) }
    }),
    transfersCents: sum(inMonth.filter((t) => t.type === 'transfer')),
    cardPaymentsCents: sum(inMonth.filter((t) => t.type === 'payment')),
    statement: inMonth,
  }
}

/** Retrato compacto do mês para o histórico (`monthly_reports`): só números e nomes, sem a lista de lançamentos. */
export function reportSnapshot(r: MonthlyReport) {
  return {
    version: 1,
    month: r.month,
    incomeCents: r.incomeCents,
    expenseCents: r.expenseCents,
    netCents: r.netCents,
    savingsPct: r.savingsPct,
    transfersCents: r.transfersCents,
    cardPaymentsCents: r.cardPaymentsCents,
    count: r.statement.length,
    byCategory: r.byCategory.map(({ category, cents, pct }) => ({ category, cents, pct })),
    byMerchant: r.byMerchant.map(({ label, cents, count }) => ({ label, cents, count })),
    byMethod: r.byMethod.map(({ label, cents, count }) => ({ label, cents, count })),
    subscriptionsCents: sum(r.subscriptions),
    installmentsCents: sum(r.installments.map((i) => i.tx)),
    recurring: r.recurring,
  }
}
